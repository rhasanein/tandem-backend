export type Role = 'owner' | 'admin' | 'member';

const RANK: Record<Role, number> = { member: 0, admin: 1, owner: 2 };

export const canInvite = (role?: Role) => role === 'owner' || role === 'admin';

export const canAnswerRequests = (role?: Role) => role === 'owner' || role === 'admin';

/**
 * What someone can do to another member. The backend has the real checks (see
 * membership.ts). This only decides which buttons to show, so nobody taps one
 * that's going to be refused.
 */
export function memberActions(mine: Role, theirs: Role) {
  const isOwner = mine === 'owner' && theirs !== 'owner';
  return {
    makeAdmin: isOwner && theirs === 'member',
    makeMember: isOwner && theirs === 'admin',
    makeOwner: isOwner,
    remove: mine !== 'member' && RANK[mine] > RANK[theirs],
  };
}
