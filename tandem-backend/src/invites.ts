import {randomInt} from "node:crypto";
import {FieldValue, Timestamp} from "firebase-admin/firestore";
import {HttpsError, onCall} from "firebase-functions/v2/https";
import {db} from "./admin";
import {countTowardsLimit} from "./limits";
import {runTransaction} from "./transactions";
import {
  creatorCanStillInvite,
  joinRequestRef,
  MAX_GROUP_SIZE,
  memberRef,
  requireProfileName,
  requirePermission,
  removalRef,
} from "./membership";
import {requireAuth, requireObject, requireString} from "./validation";

// No 0/O or 1/I/L, so codes are easy to read aloud and type.
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 8;
const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_USES_LIMIT = MAX_GROUP_SIZE;

/**
 * Generates a random invite code with a cryptographic RNG. 31^8 is about
 * 850 billion possibilities, so codes can't practically be guessed.
 * @return {string} An 8-character code.
 */
export function generateInviteCode(): string {
  let code = "";
  for (let i = 0; i < CODE_LENGTH; i++) {
    code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  }
  return code;
}

/**
 * Creates an invite code for a group. Owner and admins only.
 *
 * The code is the document ID (invites/{code}), so joining is a direct
 * lookup and `create()` guarantees two invites never share a code.
 */
export const createInvite = onCall(async (request) => {
  const uid = requireAuth(request.auth);
  const data = requireObject(request.data);
  const groupId = requireString(data, "groupId", 128);
  const maxUses = parseMaxUses(data.maxUses);

  const expiresAt = Timestamp.fromMillis(Date.now() + INVITE_TTL_MS);

  // A collision is astronomically unlikely, but retrying is cheap and makes
  // the code correct rather than "probably correct".
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = generateInviteCode();
    try {
      await runTransaction(async (tx) => {
        await requirePermission(tx, groupId, uid, "invite:create");
        await countTowardsLimit(tx, uid, "invites");
        tx.create(db.doc(`invites/${code}`), {
          groupId,
          createdBy: uid,
          createdAt: FieldValue.serverTimestamp(),
          expiresAt,
          maxUses,
          uses: 0,
          revokedAt: null,
        });
      });
      return {code, expiresAt: expiresAt.toDate().toISOString()};
    } catch (err) {
      if ((err as {code?: unknown})?.code !== 6) throw err;
    }
  }
  throw new HttpsError("internal", "Could not generate an invite code.");
});

/**
 * Asks to join the group an invite code points to. The code only gets someone
 * as far as asking: the owner or an admin lets them in with
 * `answerJoinRequest`.
 *
 * The code is checked and counted here, in one transaction with the request.
 * If two people use the last slot of an invite at the same moment, Firestore
 * runs the transactions one after the other (or aborts and retries one), so
 * the second one sees the updated `uses` and is rejected. After this the code
 * doesn't matter: cancelling it doesn't touch requests already sent with it.
 */
export const requestToJoin = onCall(async (request) => {
  const uid = requireAuth(request.auth);
  const data = requireObject(request.data);
  const code = parseCode(data);

  return runTransaction(async (tx) => {
    const inviteRef = db.doc(`invites/${code}`);
    const invite = await tx.get(inviteRef);
    if (!invite.exists) {
      throw new HttpsError("not-found", "Invite code not found.");
    }
    const groupId = invite.get("groupId") as string;
    const requestRef = joinRequestRef(groupId, uid);

    const [group, member, removal, creator, previous] = await tx.getAll(
      db.doc(`groups/${groupId}`),
      memberRef(groupId, uid),
      removalRef(groupId, uid),
      memberRef(groupId, invite.get("createdBy") as string),
      requestRef
    );
    const firstName = await requireProfileName(tx, uid);

    // Asking twice is a no-op, not an error. That makes the call safe to
    // retry (for example after a flaky network) and it doesn't use up the
    // invite again.
    if (member.exists) {
      return {groupId, status: "accepted"};
    }
    if (previous.get("status") === "pending") {
      return {groupId, status: "pending"};
    }
    if (!group.exists) {
      throw new HttpsError("not-found", "This group no longer exists.");
    }
    if ((invite.get("expiresAt") as Timestamp).toMillis() < Date.now()) {
      throw new HttpsError("failed-precondition", "This invite has expired.");
    }
    // If they left, were removed or were declined, only an invite created
    // after that works.
    const invitedAt = (invite.get("createdAt") as Timestamp).toMillis();
    if (
      removal.exists &&
      invitedAt <= (removal.get("removedAt") as Timestamp).toMillis()
    ) {
      throw new HttpsError(
        "permission-denied",
        "This invite is from before you left the group. Ask for a new one."
      );
    }
    if (
      previous.get("status") === "declined" &&
      invitedAt <= (previous.get("answeredAt") as Timestamp).toMillis()
    ) {
      throw new HttpsError(
        "permission-denied",
        "This group declined your request. Ask for a new invite to try again."
      );
    }
    if (invite.get("revokedAt") || !creatorCanStillInvite(invite, creator)) {
      throw new HttpsError(
        "failed-precondition",
        "This invite was cancelled. Ask for a new one."
      );
    }
    const maxUses = invite.get("maxUses") as number | null;
    if (maxUses !== null && invite.get("uses") >= maxUses) {
      throw new HttpsError("resource-exhausted", "This invite is used up.");
    }

    tx.set(requestRef, {
      uid,
      firstName,
      groupName: group.get("name"),
      status: "pending",
      createdAt: FieldValue.serverTimestamp(),
      answeredBy: null,
      answeredByName: null,
      answeredAt: null,
    });
    tx.update(inviteRef, {uses: FieldValue.increment(1)});
    return {groupId, status: "pending"};
  });
});

/**
 * Lets someone into the group, or declines them. Owner and admins only.
 *
 * Two admins can answer the same request at the same moment. The request is
 * read and answered in one transaction, so only the first answer counts. The
 * second admin gets a no-op if they agreed, or an error naming who answered
 * if they didn't, so nobody thinks they declined someone who's now in the
 * group.
 *
 * The group size is checked here and not when asking, because this is what
 * fills a seat.
 */
export const answerJoinRequest = onCall(async (request) => {
  const uid = requireAuth(request.auth);
  const data = requireObject(request.data);
  const groupId = requireString(data, "groupId", 128);
  const targetUid = requireString(data, "uid", 128);
  if (typeof data.accept !== "boolean") {
    throw new HttpsError("invalid-argument", "accept must be true or false.");
  }
  const answer = data.accept ? "accepted" : "declined";

  return runTransaction(async (tx) => {
    const me = await requirePermission(tx, groupId, uid, "request:answer");
    const groupRef = db.doc(`groups/${groupId}`);
    const requestRef = joinRequestRef(groupId, targetUid);
    const [group, joinRequest] = await tx.getAll(groupRef, requestRef);
    if (!joinRequest.exists) {
      throw new HttpsError("not-found", "Join request not found.");
    }
    const firstName = joinRequest.get("firstName") as string;
    const status = joinRequest.get("status") as string;

    if (status === answer) {
      return {uid: targetUid, status, alreadyAnswered: true};
    }
    if (status !== "pending") {
      throw new HttpsError(
        "failed-precondition",
        `${joinRequest.get("answeredByName")} already ${status} ${firstName}.`
      );
    }

    if (answer === "accepted") {
      if (group.get("memberCount") >= MAX_GROUP_SIZE) {
        throw new HttpsError("resource-exhausted", "This group is full.");
      }
      tx.create(memberRef(groupId, targetUid), {
        uid: targetUid,
        firstName,
        role: "member",
        joinedAt: FieldValue.serverTimestamp(),
      });
      tx.update(groupRef, {memberCount: FieldValue.increment(1)});
    }
    tx.update(requestRef, {
      status: answer,
      answeredBy: uid,
      answeredByName: me.firstName,
      answeredAt: FieldValue.serverTimestamp(),
    });
    return {uid: targetUid, status: answer, alreadyAnswered: false};
  });
});

/**
 * Lists the group's invite codes that still work, so there's something to
 * pick from when cancelling one. Owner and admins only.
 */
export const listInvites = onCall(async (request) => {
  const uid = requireAuth(request.auth);
  const data = requireObject(request.data);
  const groupId = requireString(data, "groupId", 128);

  return runTransaction(async (tx) => {
    await requirePermission(tx, groupId, uid, "invite:manage");
    const {docs} = await tx.get(
      db.collection("invites")
        .where("groupId", "==", groupId)
        .where("expiresAt", ">", Timestamp.now())
        .orderBy("expiresAt", "desc")
    );
    const creatorUids = new Set(
      docs.map((invite) => invite.get("createdBy") as string)
    );
    const creators = new Map(
      await Promise.all(
        [...creatorUids].map(async (creatorUid) =>
          [creatorUid, await tx.get(memberRef(groupId, creatorUid))] as const
        )
      )
    );

    const invites = docs.flatMap((invite) => {
      const creator = creators.get(invite.get("createdBy"));
      const maxUses = invite.get("maxUses") as number | null;
      const uses = invite.get("uses") as number;
      const usedUp = maxUses !== null && uses >= maxUses;
      if (
        !creator ||
        !creatorCanStillInvite(invite, creator) ||
        invite.get("revokedAt") ||
        usedUp
      ) {
        return [];
      }
      return [{
        code: invite.id,
        createdByName: creator.get("firstName") as string,
        expiresAt: (invite.get("expiresAt") as Timestamp)
          .toDate()
          .toISOString(),
        maxUses,
        uses,
      }];
    });
    return {invites};
  });
});

/**
 * Cancels an invite code. Owner and admins only.
 *
 * The invite is marked instead of deleted, so whoever tries it is told it
 * was cancelled. Cancelling twice is a no-op. A code from another group looks
 * the same as one that doesn't exist, so this can't be used to test codes.
 */
export const revokeInvite = onCall(async (request) => {
  const uid = requireAuth(request.auth);
  const data = requireObject(request.data);
  const groupId = requireString(data, "groupId", 128);
  const code = parseCode(data);

  await runTransaction(async (tx) => {
    await requirePermission(tx, groupId, uid, "invite:manage");
    const inviteRef = db.doc(`invites/${code}`);
    const invite = await tx.get(inviteRef);
    if (!invite.exists || invite.get("groupId") !== groupId) {
      throw new HttpsError("not-found", "Invite code not found.");
    }
    if (!invite.get("revokedAt")) {
      tx.update(inviteRef, {
        revokedAt: FieldValue.serverTimestamp(),
        revokedBy: uid,
      });
    }
  });

  return {revoked: code};
});

/**
 * Reads the invite code from the request. Anything that couldn't be a code
 * is "not found", since a character like "/" would break the document path.
 * @param {Record<string, unknown>} data The request body.
 * @return {string} The code in upper case.
 */
function parseCode(data: Record<string, unknown>): string {
  const code = requireString(data, "code", 32).toUpperCase();
  if (!/^[A-Z0-9]+$/.test(code)) {
    throw new HttpsError("not-found", "Invite code not found.");
  }
  return code;
}

/**
 * Parses the optional maxUses field. Missing means unlimited.
 * @param {unknown} value The raw value.
 * @return {number | null} A whole number from 1 to the limit, or null.
 */
function parseMaxUses(value: unknown): number | null {
  if (value === undefined || value === null) return null;
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_USES_LIMIT
  ) {
    throw new HttpsError(
      "invalid-argument",
      `maxUses must be a whole number from 1 to ${MAX_USES_LIMIT}.`
    );
  }
  return value;
}
