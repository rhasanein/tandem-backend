import {FieldValue} from "firebase-admin/firestore";
import {HttpsError, onCall} from "firebase-functions/v2/https";
import {db} from "./admin";
import {countTowardsLimit} from "./limits";
import {runTransaction} from "./transactions";
import {
  memberRef,
  outranks,
  removalRef,
  requireMember,
  requirePermission,
  requireProfileName,
  requireTargetRole,
} from "./membership";
import {requireAuth, requireObject, requireString} from "./validation";

export const GROUP_NAME_MAX = 60;

/**
 * Creates a group with the caller as its owner.
 *
 * The group doc and the owner's member doc are written in one transaction:
 * either both exist or neither does. Without that, a crash between the two
 * writes would leave a group with no members that nobody can ever manage.
 */
export const createGroup = onCall(async (request) => {
  const uid = requireAuth(request.auth);
  const data = requireObject(request.data);
  const name = requireString(data, "name", GROUP_NAME_MAX);

  const groupRef = db.collection("groups").doc();
  await runTransaction(async (tx) => {
    const firstName = await requireProfileName(tx, uid);
    await countTowardsLimit(tx, uid, "groups");
    tx.create(groupRef, {
      name,
      createdBy: uid,
      createdAt: FieldValue.serverTimestamp(),
      memberCount: 1,
    });
    tx.create(memberRef(groupRef.id, uid), {
      uid,
      firstName,
      role: "owner",
      joinedAt: FieldValue.serverTimestamp(),
    });
  });

  return {groupId: groupRef.id};
});

/**
 * Removes a member. The owner can remove anyone else, and admins can remove
 * plain members. Nobody can remove the owner, so a group always has one.
 *
 * We also save the removal, so they can't rejoin with an old invite code.
 */
export const removeMember = onCall(async (request) => {
  const uid = requireAuth(request.auth);
  const data = requireObject(request.data);
  const groupId = requireString(data, "groupId", 128);
  const targetUid = requireString(data, "uid", 128);

  await runTransaction(async (tx) => {
    const me = await requirePermission(tx, groupId, uid, "member:remove");
    const targetRole = await requireTargetRole(tx, groupId, targetUid);
    if (targetRole === "owner") {
      throw new HttpsError(
        "failed-precondition",
        "The owner can't be removed from their own group."
      );
    }
    if (!outranks(me.role, targetRole)) {
      throw new HttpsError(
        "permission-denied",
        "You can only remove people with a lower role than yours."
      );
    }
    tx.delete(memberRef(groupId, targetUid));
    tx.set(removalRef(groupId, targetUid), {
      removedBy: uid,
      removedAt: FieldValue.serverTimestamp(),
    });
    tx.update(db.doc(`groups/${groupId}`), {
      memberCount: FieldValue.increment(-1),
    });
  });

  return {removed: targetUid};
});

/**
 * Makes a member an admin, or an admin a member. Owner only.
 *
 * To change the owner, use `transferOwnership`.
 */
export const setMemberRole = onCall(async (request) => {
  const uid = requireAuth(request.auth);
  const data = requireObject(request.data);
  const groupId = requireString(data, "groupId", 128);
  const targetUid = requireString(data, "uid", 128);
  const role = data.role;
  if (role !== "admin" && role !== "member") {
    throw new HttpsError("invalid-argument", "role must be admin or member.");
  }

  await runTransaction(async (tx) => {
    await requirePermission(tx, groupId, uid, "role:assign");
    const current = await requireTargetRole(tx, groupId, targetUid);
    if (current === "owner") {
      throw new HttpsError(
        "failed-precondition",
        "Transfer ownership before changing the owner's role."
      );
    }
    tx.update(memberRef(groupId, targetUid), {role});
  });

  return {uid: targetUid, role};
});

/**
 * Hands the group to another member. The old owner becomes an admin.
 *
 * Both roles are read and changed in one transaction, so there's always
 * exactly one owner, even if two transfers happen at once or the new owner
 * leaves at the same time.
 */
export const transferOwnership = onCall(async (request) => {
  const uid = requireAuth(request.auth);
  const data = requireObject(request.data);
  const groupId = requireString(data, "groupId", 128);
  const targetUid = requireString(data, "uid", 128);

  await runTransaction(async (tx) => {
    await requirePermission(tx, groupId, uid, "ownership:transfer");
    const current = await requireTargetRole(tx, groupId, targetUid);
    if (current === "owner") {
      throw new HttpsError(
        "failed-precondition",
        "You already own this group."
      );
    }
    tx.update(memberRef(groupId, targetUid), {role: "owner"});
    tx.update(memberRef(groupId, uid), {role: "admin"});
  });

  return {ownerUid: targetUid};
});

/**
 * Leaves a group. The owner has to transfer ownership first.
 *
 * This is saved like a removal, so they need a new invite to come back.
 * Otherwise someone could dodge being removed by leaving first.
 */
export const leaveGroup = onCall(async (request) => {
  const uid = requireAuth(request.auth);
  const data = requireObject(request.data);
  const groupId = requireString(data, "groupId", 128);

  await runTransaction(async (tx) => {
    const me = await requireMember(tx, groupId, uid);
    if (me.role === "owner") {
      throw new HttpsError(
        "failed-precondition",
        "Transfer ownership before leaving the group."
      );
    }
    tx.delete(memberRef(groupId, uid));
    tx.set(removalRef(groupId, uid), {
      removedBy: uid,
      removedAt: FieldValue.serverTimestamp(),
    });
    tx.update(db.doc(`groups/${groupId}`), {
      memberCount: FieldValue.increment(-1),
    });
  });

  return {left: groupId};
});
