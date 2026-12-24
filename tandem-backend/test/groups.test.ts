import {afterAll, beforeAll, describe, expect, it} from "vitest";
import {
  adminDb,
  join,
  newUser,
  newUserWithProfile,
  TestUser,
} from "./helpers";

describe("createGroup", () => {
  let owner: TestUser;
  beforeAll(async () => {
    owner = await newUserWithProfile("Olivia");
  });
  afterAll(() => owner.close());

  it("creates the group and the owner membership together", async () => {
    const {groupId} = await owner.call<{groupId: string}>("createGroup", {
      name: "Senior Year",
    });

    const group = await adminDb.doc(`groups/${groupId}`).get();
    expect(group.data()).toMatchObject({
      name: "Senior Year",
      createdBy: owner.uid,
      memberCount: 1,
    });
    const member = await adminDb
      .doc(`groups/${groupId}/members/${owner.uid}`)
      .get();
    expect(member.data()).toMatchObject({
      uid: owner.uid,
      firstName: "Olivia",
      role: "owner",
    });
  });

  it("requires a profile first and writes nothing without one", async () => {
    const noProfile = await newUser();
    await expect(
      noProfile.call("createGroup", {name: "Ghost group"})
    ).rejects.toMatchObject({code: "functions/failed-precondition"});

    const orphans = await adminDb
      .collection("groups")
      .where("createdBy", "==", noProfile.uid)
      .get();
    expect(orphans.empty).toBe(true);
    await noProfile.close();
  });

  it("rejects a blank name", async () => {
    await expect(
      owner.call("createGroup", {name: "  "})
    ).rejects.toMatchObject({code: "functions/invalid-argument"});
  });
});

describe("invites", () => {
  let owner: TestUser;
  let groupId: string;
  beforeAll(async () => {
    owner = await newUserWithProfile("Olivia");
    ({groupId} = await owner.call<{groupId: string}>("createGroup", {
      name: "Roommates",
    }));
  });
  afterAll(() => owner.close());

  const invite = async (maxUses?: number) =>
    (await owner.call<{code: string}>("createInvite", {groupId, maxUses}))
      .code;

  it("lets a friend ask to join with a code", async () => {
    const code = await invite();
    expect(code).toMatch(/^[A-Z2-9]{8}$/);

    const friend = await newUserWithProfile("Farah");
    const result = await friend.call("requestToJoin", {
      code: code.toLowerCase(),
    });
    expect(result).toEqual({groupId, status: "pending"});

    const member = await adminDb
      .doc(`groups/${groupId}/members/${friend.uid}`)
      .get();
    expect(member.exists).toBe(false);
    await friend.close();
  });

  it("treats asking after you're in as a no-op", async () => {
    const code = await invite();
    const friend = await newUserWithProfile();
    await join(friend, code, owner);

    const again = await friend.call("requestToJoin", {code});
    expect(again).toEqual({groupId, status: "accepted"});
    expect((await adminDb.doc(`invites/${code}`).get()).get("uses")).toBe(1);
    await friend.close();
  });

  it("stops a used-up invite", async () => {
    const code = await invite(1);
    const first = await newUserWithProfile();
    const second = await newUserWithProfile();
    await first.call("requestToJoin", {code});
    await expect(second.call("requestToJoin", {code})).rejects.toMatchObject({
      code: "functions/resource-exhausted",
    });
    await Promise.all([first.close(), second.close()]);
  });

  it("rejects an expired invite", async () => {
    const code = await invite();
    await adminDb.doc(`invites/${code}`).update({
      expiresAt: new Date(Date.now() - 1000),
    });
    const friend = await newUserWithProfile();
    await expect(friend.call("requestToJoin", {code})).rejects.toMatchObject({
      code: "functions/failed-precondition",
    });
    await friend.close();
  });

  it("rejects an unknown code", async () => {
    const friend = await newUserWithProfile();
    await expect(
      friend.call("requestToJoin", {code: "NOPE2345"})
    ).rejects.toMatchObject({code: "functions/not-found"});
    await friend.close();
  });

  it("only lets the owner create invites", async () => {
    const member = await newUserWithProfile();
    await join(member, await invite(), owner);
    await expect(
      member.call("createInvite", {groupId})
    ).rejects.toMatchObject({code: "functions/permission-denied"});

    const outsider = await newUserWithProfile();
    await expect(
      outsider.call("createInvite", {groupId})
    ).rejects.toMatchObject({code: "functions/not-found"});
    await Promise.all([member.close(), outsider.close()]);
  });

  it("validates maxUses", async () => {
    await expect(
      owner.call("createInvite", {groupId, maxUses: 0})
    ).rejects.toMatchObject({code: "functions/invalid-argument"});
  });
});

describe("removeMember", () => {
  it("lets only the owner remove members, never the owner", async () => {
    const owner = await newUserWithProfile();
    const {groupId} = await owner.call<{groupId: string}>("createGroup", {
      name: "Team",
    });
    const {code} = await owner.call<{code: string}>("createInvite", {groupId});
    const a = await newUserWithProfile();
    const b = await newUserWithProfile();
    await join(a, code, owner);
    await join(b, code, owner);

    await expect(
      a.call("removeMember", {groupId, uid: b.uid})
    ).rejects.toMatchObject({code: "functions/permission-denied"});
    await expect(
      owner.call("removeMember", {groupId, uid: owner.uid})
    ).rejects.toMatchObject({code: "functions/failed-precondition"});

    await owner.call("removeMember", {groupId, uid: b.uid});
    const group = await adminDb.doc(`groups/${groupId}`).get();
    expect(group.get("memberCount")).toBe(2);
    expect(
      (await adminDb.doc(`groups/${groupId}/members/${b.uid}`).get()).exists
    ).toBe(false);
    await Promise.all([owner.close(), a.close(), b.close()]);
  });

  it("stops a removed member from rejoining with an old invite", async () => {
    const owner = await newUserWithProfile();
    const {groupId} = await owner.call<{groupId: string}>("createGroup", {
      name: "Team",
    });
    const invite = async () =>
      (await owner.call<{code: string}>("createInvite", {groupId})).code;
    const oldCode = await invite();
    const friend = await newUserWithProfile();
    await join(friend, oldCode, owner);
    await owner.call("removeMember", {groupId, uid: friend.uid});

    await expect(
      friend.call("requestToJoin", {code: oldCode})
    ).rejects.toMatchObject({code: "functions/permission-denied"});

    // The old code still works for everyone else, and a new one lets the
    // removed person back in.
    const other = await newUserWithProfile();
    await join(other, oldCode, owner);
    await join(friend, await invite(), owner);
    const group = await adminDb.doc(`groups/${groupId}`).get();
    expect(group.get("memberCount")).toBe(3);
    await Promise.all([owner.close(), friend.close(), other.close()]);
  });
});
