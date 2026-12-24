import {afterEach, beforeEach, describe, expect, it} from "vitest";
import {adminDb, join, newUserWithProfile, TestUser} from "./helpers";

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
    await join(user, code, owner);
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
  it("lets members leave, and come back only with a new invite", async () => {
    const {code} = await owner.call<{code: string}>("createInvite", {groupId});
    await member.call("leaveGroup", {groupId});
    expect(await roleOf(member)).toBeUndefined();
    expect(await memberCount()).toBe(4);

    // Otherwise leaving first would be a way around being removed.
    await expect(member.call("requestToJoin", {code})).rejects
      .toMatchObject(denied);
    const {code: newCode} = await owner.call<{code: string}>("createInvite", {
      groupId,
    });
    await join(member, newCode, owner);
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

describe("invite codes", () => {
  const invite = async (user: TestUser, maxUses?: number) =>
    (await user.call<{code: string}>("createInvite", {groupId, maxUses}))
      .code;
  const listed = async (user: TestUser) =>
    (await user.call<{invites: {code: string}[]}>("listInvites", {groupId}))
      .invites.map((i) => i.code);

  it("stop working once they're cancelled", async () => {
    const code = await invite(owner);
    await admin.call("revokeInvite", {groupId, code});
    await expect(outsider.call("requestToJoin", {code}))
      .rejects.toMatchObject(failedPrecondition);
    // Cancelling again is fine.
    await admin.call("revokeInvite", {groupId, code});
    expect(await memberCount()).toBe(5);
  });

  it("can only be listed and cancelled by the owner and admins", async () => {
    const code = await invite(owner);
    for (const name of ["listInvites", "revokeInvite"]) {
      await expect(member.call(name, {groupId, code}))
        .rejects.toMatchObject(denied);
      await expect(outsider.call(name, {groupId, code}))
        .rejects.toMatchObject(notFound);
    }
    await outsider.call("requestToJoin", {code});
  });

  it("can't be cancelled from another group", async () => {
    const code = await invite(owner);
    const other = await outsider.call<{groupId: string}>("createGroup", {
      name: "Other",
    });
    await expect(
      outsider.call("revokeInvite", {groupId: other.groupId, code})
    ).rejects.toMatchObject(notFound);
    expect(await listed(owner)).toContain(code);
  });

  it("stop working when whoever made them is removed", async () => {
    const code = await invite(admin);
    await owner.call("removeMember", {groupId, uid: admin.uid});
    await expect(outsider.call("requestToJoin", {code}))
      .rejects.toMatchObject(failedPrecondition);
    expect(await listed(owner)).not.toContain(code);

    // Coming back as an admin doesn't turn the old code on again.
    await join(admin, await invite(owner), owner);
    await owner.call("setMemberRole", {
      groupId,
      uid: admin.uid,
      role: "admin",
    });
    await expect(outsider.call("requestToJoin", {code}))
      .rejects.toMatchObject(failedPrecondition);
  });

  it("stop working when whoever made them is demoted", async () => {
    const code = await invite(admin);
    await owner.call("setMemberRole", {
      groupId,
      uid: admin.uid,
      role: "member",
    });
    await expect(outsider.call("requestToJoin", {code}))
      .rejects.toMatchObject(failedPrecondition);
  });

  it("are listed only while they work", async () => {
    const [good, used, expired, cancelled] = [
      await invite(admin),
      await invite(owner, 1),
      await invite(owner),
      await invite(owner),
    ];
    await outsider.call("requestToJoin", {code: used});
    await adminDb.doc(`invites/${expired}`).update({
      expiresAt: new Date(Date.now() - 1000),
    });
    await owner.call("revokeInvite", {groupId, code: cancelled});

    const codes = await listed(owner);
    expect(codes).toContain(good);
    for (const code of [used, expired, cancelled]) {
      expect(codes).not.toContain(code);
    }
  });

  it("that can't exist are just not found", async () => {
    await expect(outsider.call("requestToJoin", {code: "A/B"}))
      .rejects.toMatchObject(notFound);
  });
});
