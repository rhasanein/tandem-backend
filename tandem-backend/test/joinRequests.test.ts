import {afterEach, beforeEach, describe, expect, it} from "vitest";
import {adminDb, join, newUserWithProfile, TestUser} from "./helpers";

/**
 * Asking to join and being let in. Every test starts from a fresh group with
 * an owner, an admin and a member, plus Mia, who has just asked to join.
 */
let groupId: string;
let code: string;
let owner: TestUser;
let admin: TestUser;
let member: TestUser;
let mia: TestUser;

beforeEach(async () => {
  [owner, admin, member, mia] = await Promise.all(
    ["Olivia", "Adam", "Max", "Mia"].map((name) => newUserWithProfile(name))
  );
  ({groupId} = await owner.call<{groupId: string}>("createGroup", {
    name: "Roommates",
  }));
  ({code} = await owner.call<{code: string}>("createInvite", {groupId}));
  await join(admin, code, owner);
  await join(member, code, owner);
  await owner.call("setMemberRole", {groupId, uid: admin.uid, role: "admin"});
  await mia.call("requestToJoin", {code});
});

afterEach(() =>
  Promise.all([owner, admin, member, mia].map((u) => u.close()))
);

const answer = (user: TestUser, accept: unknown, uid = mia.uid) =>
  user.call("answerJoinRequest", {groupId, uid, accept});
const requestDoc = () =>
  adminDb.doc(`groups/${groupId}/joinRequests/${mia.uid}`).get();
const memberDoc = () =>
  adminDb.doc(`groups/${groupId}/members/${mia.uid}`).get();
const memberCount = async () =>
  (await adminDb.doc(`groups/${groupId}`).get()).get("memberCount");
const newCode = async () =>
  (await owner.call<{code: string}>("createInvite", {groupId})).code;

const denied = {code: "functions/permission-denied"};
const notFound = {code: "functions/not-found"};
const failedPrecondition = {code: "functions/failed-precondition"};

describe("requestToJoin", () => {
  it("only asks: they aren't in the group yet", async () => {
    expect((await requestDoc()).data()).toMatchObject({
      uid: mia.uid,
      firstName: "Mia",
      groupName: "Roommates",
      status: "pending",
      answeredBy: null,
    });
    expect((await memberDoc()).exists).toBe(false);
    expect(await memberCount()).toBe(3);
    await expect(mia.call("addBucketItem", {groupId, title: "Hike"}))
      .rejects.toMatchObject(notFound);
  });

  it("asking again while waiting doesn't use the code twice", async () => {
    const uses = async () =>
      (await adminDb.doc(`invites/${code}`).get()).get("uses");
    const before = await uses();
    expect(await mia.call("requestToJoin", {code}))
      .toEqual({groupId, status: "pending"});
    expect(await uses()).toBe(before);
  });
});

describe("answerJoinRequest", () => {
  it("lets them in as a plain member", async () => {
    expect(await answer(admin, true)).toEqual({
      uid: mia.uid,
      status: "accepted",
      alreadyAnswered: false,
    });
    expect((await memberDoc()).data()).toMatchObject({
      uid: mia.uid,
      firstName: "Mia",
      role: "member",
    });
    expect((await requestDoc()).data()).toMatchObject({
      status: "accepted",
      answeredBy: admin.uid,
      answeredByName: "Adam",
    });
    expect(await memberCount()).toBe(4);
  });

  it("keeps them out when declined, until they get a new code", async () => {
    await answer(admin, false);
    expect((await memberDoc()).exists).toBe(false);
    expect(await memberCount()).toBe(3);

    await expect(mia.call("requestToJoin", {code}))
      .rejects.toMatchObject(denied);
    await join(mia, await newCode(), owner);
    expect((await memberDoc()).exists).toBe(true);
  });

  it("is a no-op if they agree, an error if they don't", async () => {
    await answer(admin, true);
    expect(await answer(owner, true))
      .toMatchObject({status: "accepted", alreadyAnswered: true});
    await expect(answer(owner, false)).rejects
      .toMatchObject(failedPrecondition);
    await expect(answer(owner, false)).rejects
      .toThrow("Adam already accepted Mia.");
    expect((await memberDoc()).exists).toBe(true);
    expect(await memberCount()).toBe(4);
  });

  it("is only for the owner and admins", async () => {
    await expect(answer(member, true)).rejects.toMatchObject(denied);
    // Same as a group that doesn't exist, even though Mia knows it does.
    await expect(answer(mia, true)).rejects.toMatchObject(notFound);
    expect((await memberDoc()).exists).toBe(false);
  });

  it("needs a request and a clear yes or no", async () => {
    await expect(answer(owner, true, "nobody"))
      .rejects.toMatchObject(notFound);
    await expect(answer(owner, "yes"))
      .rejects.toMatchObject({code: "functions/invalid-argument"});
  });

  it("still works after the code is cancelled", async () => {
    await owner.call("revokeInvite", {groupId, code});
    await answer(owner, true);
    expect((await memberDoc()).exists).toBe(true);
  });

  it("won't go over the group size, and the request stays open", async () => {
    await adminDb.doc(`groups/${groupId}`).update({memberCount: 50});
    await expect(answer(owner, true))
      .rejects.toMatchObject({code: "functions/resource-exhausted"});
    expect((await requestDoc()).get("status")).toBe("pending");
  });

  it("an old yes doesn't let someone back in after they leave", async () => {
    await answer(owner, true);
    await mia.call("leaveGroup", {groupId});
    expect(await answer(owner, true)).toMatchObject({alreadyAnswered: true});
    expect((await memberDoc()).exists).toBe(false);

    await mia.call("requestToJoin", {code: await newCode()});
    expect((await requestDoc()).get("status")).toBe("pending");
  });
});
