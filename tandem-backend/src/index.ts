import {setGlobalOptions} from "firebase-functions/v2";

// Cost guardrail: cap how many instances each function can scale to.
setGlobalOptions({maxInstances: 10});

export {createProfile} from "./profiles";
export {
  createGroup,
  leaveGroup,
  removeMember,
  setMemberRole,
  transferOwnership,
} from "./groups";
export {
  answerJoinRequest,
  createInvite,
  listInvites,
  requestToJoin,
  revokeInvite,
} from "./invites";
export {addBucketItem, completeBucketItem} from "./bucketList";
export {createMemory, getPhotoUrls, startPhotoUpload} from "./memories";
