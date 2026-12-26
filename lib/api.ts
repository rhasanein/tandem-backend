import { httpsCallable } from 'firebase/functions';
import { ref, uploadBytes } from 'firebase/storage';
import { functions, storage } from './firebase';
import { withRetry } from './retry';
import type { Role } from './roles';

/** Every write goes through one of these Cloud Functions. */
function callable<Input, Output>(name: string) {
  const fn = httpsCallable<Input, Output>(functions, name);
  return (input: Input) => withRetry(async () => (await fn(input)).data);
}

export const createProfile = callable<{ firstName: string }, { uid: string }>('createProfile');

export const createGroup = callable<{ name: string }, { groupId: string }>('createGroup');

export const createInvite = callable<{ groupId: string }, { code: string; expiresAt: string }>(
  'createInvite'
);

export type RequestStatus = 'pending' | 'accepted' | 'declined';

export const requestToJoin = callable<
  { code: string },
  { groupId: string; status: Exclude<RequestStatus, 'declined'> }
>('requestToJoin');

export const answerJoinRequest = callable<
  { groupId: string; uid: string; accept: boolean },
  { uid: string; status: RequestStatus; alreadyAnswered: boolean }
>('answerJoinRequest');

export interface Invite {
  code: string;
  createdByName: string;
  expiresAt: string;
  maxUses: number | null;
  uses: number;
}

export const listInvites = callable<{ groupId: string }, { invites: Invite[] }>('listInvites');

export const revokeInvite = callable<{ groupId: string; code: string }, { revoked: string }>(
  'revokeInvite'
);

export const removeMember = callable<{ groupId: string; uid: string }, { removed: string }>(
  'removeMember'
);

export const setMemberRole = callable<
  { groupId: string; uid: string; role: Exclude<Role, 'owner'> },
  { uid: string; role: Role }
>('setMemberRole');

export const transferOwnership = callable<{ groupId: string; uid: string }, { ownerUid: string }>(
  'transferOwnership'
);

export const leaveGroup = callable<{ groupId: string }, { left: string }>('leaveGroup');

export const addBucketItem = callable<
  { groupId: string; title: string; personal?: boolean },
  { itemId: string }
>('addBucketItem');

export const completeBucketItem = callable<
  { groupId: string; itemId: string },
  { alreadyCompleted: boolean }
>('completeBucketItem');

export const createMemory = callable<
  { groupId: string; photoPath: string; itemId?: string },
  { memoryId: string; alreadyExists: boolean }
>('createMemory');

export const getPhotoUrls = callable<
  { groupId: string; memoryIds: string[] },
  { urls: Record<string, string>; expiresAt: string }
>('getPhotoUrls');

const startPhotoUpload = callable<
  { groupId: string; contentType: string },
  { photoPath: string }
>('startPhotoUpload');

const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic'];

/** Uploads a photo to the caller's folder in the group and returns its path. */
export async function uploadPhoto(groupId: string, uri: string): Promise<string> {
  const blob = await (await fetch(uri)).blob();
  const contentType = PHOTO_TYPES.includes(blob.type) ? blob.type : 'image/jpeg';
  const { photoPath } = await startPhotoUpload({ groupId, contentType });
  await uploadBytes(ref(storage, photoPath), blob, { contentType });
  return photoPath;
}
