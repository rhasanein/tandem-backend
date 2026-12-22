import {afterEach, beforeEach, describe, expect, it} from "vitest";
import {adminDb, newUserWithProfile, TestUser} from "./helpers";

/**
 * Group roles end to end. Every test starts from a fresh group with an
 * owner, two admins and two members, plus someone who isn't in it.
 */
let groupId: string;
let owner: TestUser;
let admin: TestUser;
let admin2: TestUser;
let member: TestUser;
let member2: TestUser;
let outsider: TestUser;

beforeEach(async () => {
  [owner, admin, admin2, member, member2, outsider] = await Promise.all(
    Array.from({length: 6}, () => newUserWithProfile())
  );
  ({groupId} = await owner.call<{groupId: string}>("createGroup", {
    name: "Roles",
  }));
  const {code} = await owner.call<{code: string}>("createInvite", {groupId});
  for (const user of [admin, admin2, member, member2]) {
    await user.call("joinGroup", {code});
  }
  for (const user of [admin, admin2]) {
    await owner.call("setMemberRole", {groupId, uid: user.uid, role: "admin"});
  }
});

afterEach(() =>
  Promise.all(
    [owner, admin, admin2, member, member2, outsider].map((u) => u.close())
  )
);

const roleOf = async (user: TestUser) =>
  (await adminDb.doc(`groups/${groupId}/members/${user.uid}`).get())
    .get("role");

const memberCount = async () =>
  (await adminDb.doc(`groups/${groupId}`).get()).get("memberCount");

const denied = {code: "functions/permission-denied"};
const notFound = {code: "functions/not-found"};
const failedPrecondition = {code: "functions/failed-precondition"};

describe("setMemberRole", () => {
  it("lets the owner promote and demote", async () => {
    expect(await roleOf(admin)).toBe("admin");
    await owner.call("setMemberRole", {
      groupId,
      uid: admin.uid,
      role: "member",
    });
    expect(await roleOf(admin)).toBe("member");
  });

  it("rejects everyone else, including promoting yourself", async () => {
    const promote = {groupId, uid: member.uid, role: "admin"};
    await expect(admin.call("setMemberRole", promote))
      .rejects.toMatchObject(denied);
    await expect(member.call("setMemberRole", promote))
      .rejects.toMatchObject(denied);
    await expect(outsider.call("setMemberRole", promote))
      .rejects.toMatchObject(notFound);
    expect(await roleOf(member)).toBe("member");
  });

  it("can't create a second owner or demote the only one", async () => {
    await expect(
      owner.call("setMemberRole", {groupId, uid: admin.uid, role: "owner"})
    ).rejects.toMatchObject({code: "functions/invalid-argument"});
    await expect(
      owner.call("setMemberRole", {groupId, uid: owner.uid, role: "member"})
    ).rejects.toMatchObject(failedPrecondition);
    expect(await roleOf(owner)).toBe("owner");
  });
});

describe("admin permissions", () => {
  it("can invite, and lose that right when demoted", async () => {
    await admin.call("createInvite", {groupId});
    await owner.call("setMemberRole", {
      groupId,
      uid: admin.uid,
      role: "member",
    });
    await expect(admin.call("createInvite", {groupId}))
      .rejects.toMatchObject(denied);
  });

  it("can remove members, but not other admins or the owner", async () => {
    await admin.call("removeMember", {groupId, uid: member.uid});
    expect(await roleOf(member)).toBeUndefined();

    await expect(admin.call("removeMember", {groupId, uid: admin2.uid}))
      .rejects.toMatchObject(denied);
    await expect(admin.call("removeMember", {groupId, uid: owner.uid}))
      .rejects.toMatchObject(failedPrecondition);
    expect(await memberCount()).toBe(4);
  });
});

describe("transferOwnership", () => {
  it("swaps the roles and moves the permissions with them", async () => {
    await owner.call("transferOwnership", {groupId, uid: member.uid});
    expect(await roleOf(member)).toBe("owner");
    expect(await roleOf(owner)).toBe("admin");

    await expect(
      owner.call("transferOwnership", {groupId, uid: owner.uid})
    ).rejects.toMatchObject(denied);
    await member.call("setMemberRole", {
      groupId,
      uid: owner.uid,
      role: "member",
    });
    expect(await roleOf(owner)).toBe("member");
  });

  it("only goes from the owner to someone else in the group", async () => {
    await expect(
      admin.call("transferOwnership", {groupId, uid: admin.uid})
    ).rejects.toMatchObject(denied);
    await expect(
      owner.call("transferOwnership", {groupId, uid: outsider.uid})
    ).rejects.toMatchObject(notFound);
    await expect(
      owner.call("transferOwnership", {groupId, uid: owner.uid})
    ).rejects.toMatchObject(failedPrecondition);
    expect(await roleOf(owner)).toBe("owner");
  });
});

describe("leaveGroup", () => {
  it("lets members leave, and come back with the same invite", async () => {
    const {code} = await owner.call<{code: string}>("createInvite", {groupId});
    await member.call("leaveGroup", {groupId});
    expect(await roleOf(member)).toBeUndefined();
    expect(await memberCount()).toBe(4);

    await member.call("joinGroup", {code});
    expect(await memberCount()).toBe(5);
  });

  it("makes the owner transfer first", async () => {
    await expect(owner.call("leaveGroup", {groupId}))
      .rejects.toMatchObject(failedPrecondition);
    await owner.call("transferOwnership", {groupId, uid: admin.uid});
    await owner.call("leaveGroup", {groupId});
    expect(await roleOf(admin)).toBe("owner");
    expect(await memberCount()).toBe(4);
  });

  it("hides the group from outsiders", async () => {
    await expect(outsider.call("leaveGroup", {groupId}))
      .rejects.toMatchObject(notFound);
  });
});
