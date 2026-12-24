import {
  DocumentReference,
  DocumentSnapshot,
  Timestamp,
  Transaction,
} from "firebase-admin/firestore";
import {HttpsError} from "firebase-functions/v2/https";
import {db} from "./admin";

/**
 * Role-based access control for groups.
 *
 * Membership lives at groups/{groupId}/members/{uid}. That document is the
 * single source of truth for "is this user in the group, and with what
 * role". Both Cloud Functions (here) and security rules (firestore.rules,
 * storage.rules) read the same document, so they can't disagree.
 */
export type Role = "owner" | "admin" | "member";

/** Everything a group member might be allowed to do. */
export type Permission =
  | "content:write"
  | "invite:create"
  | "invite:manage"
  | "request:answer"
  | "member:remove"
  | "role:assign"
  | "ownership:transfer";

/**
 * Who can do what. Functions check a permission here instead of comparing
 * role names, so there's only one place to change.
 */
const PERMISSIONS: Record<Permission, readonly Role[]> = {
  "content:write": ["owner", "admin", "member"],
  "invite:create": ["owner", "admin"],
  "invite:manage": ["owner", "admin"],
  "request:answer": ["owner", "admin"],
  "member:remove": ["owner", "admin"],
  "role:assign": ["owner"],
  "ownership:transfer": ["owner"],
};

const RANK: Record<Role, number> = {member: 0, admin: 1, owner: 2};

/**
 * Whether a role includes a permission.
 * @param {Role} role The role.
 * @param {Permission} permission The permission.
 * @return {boolean} True if the policy table allows it.
 */
export function can(role: Role, permission: Permission): boolean {
  return PERMISSIONS[permission].includes(role);
}

/**
 * Whether one role is above another. This is what stops admins from
 * removing each other or the owner.
 * @param {Role} actor The role of the person acting.
 * @param {Role} target The role of the person being acted on.
 * @return {boolean} True if the actor ranks higher.
 */
export function outranks(actor: Role, target: Role): boolean {
  return RANK[actor] > RANK[target];
}

export const MAX_GROUP_SIZE = 50;

export interface Membership {
  role: Role;
  firstName: string;
}

/**
 * Reference to a member document.
 * @param {string} groupId The group.
 * @param {string} uid The user.
 * @return {DocumentReference} groups/{groupId}/members/{uid}
 */
export function memberRef(groupId: string, uid: string): DocumentReference {
  return db.doc(`groups/${groupId}/members/${uid}`);
}

/**
 * Reference to the record of someone leaving or being removed.
 * `requestToJoin` uses it to block their old invites.
 * @param {string} groupId The group.
 * @param {string} uid The user who left or was removed.
 * @return {DocumentReference} groups/{groupId}/removals/{uid}
 */
export function removalRef(groupId: string, uid: string): DocumentReference {
  return db.doc(`groups/${groupId}/removals/${uid}`);
}

/**
 * Reference to someone's request to join. The uid is the document ID, so
 * nobody can have two requests in the same group.
 * @param {string} groupId The group.
 * @param {string} uid The user asking to join.
 * @return {DocumentReference} groups/{groupId}/joinRequests/{uid}
 */
export function joinRequestRef(
  groupId: string,
  uid: string
): DocumentReference {
  return db.doc(`groups/${groupId}/joinRequests/${uid}`);
}

/**
 * Inside a transaction, checks that `uid` belongs to the group with a role
 * that includes `permission`. Reading the member doc inside the transaction
 * means that if the role changes before we commit, Firestore retries us and
 * we re-check against the new value.
 *
 * Non-members get `not-found` rather than `permission-denied`, so a caller
 * can't use error messages to probe which group IDs exist.
 * @param {Transaction} tx The running transaction.
 * @param {string} groupId The group.
 * @param {string} uid The caller.
 * @param {Permission} permission What the caller is trying to do.
 * @return {Promise<Membership>} The caller's role and name.
 */
export async function requirePermission(
  tx: Transaction,
  groupId: string,
  uid: string,
  permission: Permission
): Promise<Membership> {
  const me = await requireMember(tx, groupId, uid);
  if (!can(me.role, permission)) {
    throw new HttpsError(
      "permission-denied",
      `Only a group ${PERMISSIONS[permission].join(" or ")} can do this.`
    );
  }
  return me;
}

/**
 * Inside a transaction, checks that `uid` belongs to the group, whatever
 * their role.
 * @param {Transaction} tx The running transaction.
 * @param {string} groupId The group.
 * @param {string} uid The caller.
 * @return {Promise<Membership>} The caller's role and name.
 */
export async function requireMember(
  tx: Transaction,
  groupId: string,
  uid: string
): Promise<Membership> {
  const snap = await tx.get(memberRef(groupId, uid));
  if (!snap.exists) {
    throw new HttpsError("not-found", "Group not found.");
  }
  return {
    role: snap.get("role") as Role,
    firstName: snap.get("firstName") as string,
  };
}

/**
 * Whether an invite is still backed by the person who made it: they're in
 * the group, still allowed to invite, and haven't left since. We check this
 * when the code is used, so losing access also turns off their codes.
 * @param {DocumentSnapshot} invite The invite.
 * @param {DocumentSnapshot} creator The member doc of whoever made it.
 * @return {boolean} False if the code shouldn't work anymore.
 */
export function creatorCanStillInvite(
  invite: DocumentSnapshot,
  creator: DocumentSnapshot
): boolean {
  return (
    creator.exists &&
    can(creator.get("role") as Role, "invite:create") &&
    (creator.get("joinedAt") as Timestamp).toMillis() <=
      (invite.get("createdAt") as Timestamp).toMillis()
  );
}

/**
 * Inside a transaction, reads the member an action is aimed at.
 * @param {Transaction} tx The running transaction.
 * @param {string} groupId The group.
 * @param {string} uid The target member.
 * @return {Promise<Role>} The target's current role.
 */
export async function requireTargetRole(
  tx: Transaction,
  groupId: string,
  uid: string
): Promise<Role> {
  const snap = await tx.get(memberRef(groupId, uid));
  if (!snap.exists) {
    throw new HttpsError("not-found", "That user isn't in this group.");
  }
  return snap.get("role") as Role;
}

/**
 * Inside a transaction, reads the caller's profile. Group features need one
 * (we copy the first name onto the member doc).
 * @param {Transaction} tx The running transaction.
 * @param {string} uid The caller.
 * @return {Promise<string>} The caller's first name.
 */
export async function requireProfileName(
  tx: Transaction,
  uid: string
): Promise<string> {
  const snap = await tx.get(db.doc(`users/${uid}`));
  if (!snap.exists) {
    throw new HttpsError(
      "failed-precondition",
      "Create your profile before joining groups."
    );
  }
  return snap.get("firstName") as string;
}
