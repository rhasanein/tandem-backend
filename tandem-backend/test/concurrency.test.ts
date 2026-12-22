import {randomUUID} from "node:crypto";
import {afterAll, beforeAll, describe, expect, it} from "vitest";
import {adminDb, newUserWithProfile, TestUser} from "./helpers";

/**
 * Concurrency tests: many real clients hit the same documents at the same
 * moment, and we check the invariants still hold afterwards.
 *
 * Each TestUser is its own client app with its own ID token, so these are
 * separate HTTP requests racing through the Functions emulator into the
 * Firestore emulator, the same shape of traffic as several phones.
 */

/**
 * Warms up the emulator before the race tests.
 *
 * Cold workers start at different times, so the calls reached Firestore one
 * by one and never really raced. Some tests passed even with transactions
 * removed. Each call here has to reach Firestore, so the connection is open
 * too. It uses its own group, so it doesn't affect the tests.
 */
beforeAll(async () => {
  const warmer = await newUserWithProfile("Warmer");
  const {groupId} = await warmer.call<{groupId: string}>("createGroup", {
    name: "Warm-up",
  });
  const photoPath = `groups/${groupId}/uploads/${warmer.uid}/warm.jpg`;
  await warmer.upload(photoPath, new Uint8Array([1]), "image/jpeg");

  // [function, most simultaneous calls in any test, input]
  const warmups: [string, number, object][] = [
    ["joinGroup", 10, {code: "WARMUP"}],
    ["removeMember", 7, {groupId, uid: "nobody"}],
    ["transferOwnership", 5, {groupId, uid: "nobody"}],
    ["leaveGroup", 4, {groupId}],
    ["completeBucketItem", 6, {groupId, itemId: "nothing"}],
    ["createMemory", 4, {groupId, photoPath}],
  ];
  for (const [name, count, data] of warmups) {
    await Promise.allSettled(
      Array.from({length: count}, () => warmer.call(name, data))
    );
  }
  await warmer.close();
}, 180_000);

const users: TestUser[] = [];
afterAll(() => Promise.all(users.map((u) => u.close())));

/**
 * Wraps a user's `call` the way a real app should: when the backend says
 * `aborted` (too much contention, nothing was written), wait a random
 * moment and try again. Random "jitter" stops every client from retrying
 * at the same instant and colliding again.
 * @param {TestUser} user The user to wrap.
 * @return {TestUser} The same user, with a retrying `call`.
 */
function withRetry(user: TestUser): TestUser {
  const call = user.call.bind(user);
  return {
    ...user,
    call: async <T>(name: string, data?: unknown): Promise<T> => {
      for (let attempt = 1; ; attempt++) {
        try {
          return await call<T>(name, data);
        } catch (err) {
          const aborted = (err as {code?: string}).code === "functions/aborted";
          if (!aborted || attempt === 5) throw err;
          const delayMs = Math.random() * 200 * attempt;
          await new Promise((r) => setTimeout(r, delayMs));
        }
      }
    },
  };
}

const makeUsers = async (n: number, prefix = "User") => {
  const created = await Promise.all(
    Array.from({length: n}, (_, i) => newUserWithProfile(`${prefix}${i}`))
  );
  users.push(...created);
  return created.map(withRetry);
};

const fulfilled = <T>(results: PromiseSettledResult<T>[]) =>
  results.filter(
    (r): r is PromiseFulfilledResult<T> => r.status === "fulfilled"
  );

const rejectionCodes = (results: PromiseSettledResult<unknown>[]) =>
  results
    .filter((r): r is PromiseRejectedResult => r.status === "rejected")
    .map((r) => (r.reason as {code?: string}).code);

/**
 * Creates a group owned by a fresh user.
 * @return {Promise<{owner: TestUser, groupId: string}>} The group.
 */
async function newGroup() {
  const [owner] = await makeUsers(1, "Owner");
  const {groupId} = await owner.call<{groupId: string}>("createGroup", {
    name: `Race ${randomUUID().slice(0, 6)}`,
  });
  return {owner, groupId};
}

/**
 * Checks the denormalized counter matches the real number of member docs.
 * @param {string} groupId The group to check.
 */
async function expectMemberCountConsistent(groupId: string) {
  const [group, members] = await Promise.all([
    adminDb.doc(`groups/${groupId}`).get(),
    adminDb.collection(`groups/${groupId}/members`).get(),
  ]);
  expect(group.get("memberCount")).toBe(members.size);
}

describe("joining under contention", {timeout: 60_000}, () => {
  it("a single-use invite admits exactly one of 8 simultaneous joiners",
    async () => {
      const {owner, groupId} = await newGroup();
      const {code} = await owner.call<{code: string}>("createInvite", {
        groupId,
        maxUses: 1,
      });
      const racers = await makeUsers(8);

      const results = await Promise.allSettled(
        racers.map((u) => u.call("joinGroup", {code}))
      );

      expect(fulfilled(results)).toHaveLength(1);
      expect(new Set(rejectionCodes(results))).toEqual(
        new Set(["functions/resource-exhausted"])
      );
      const invite = await adminDb.doc(`invites/${code}`).get();
      expect(invite.get("uses")).toBe(1);
      await expectMemberCountConsistent(groupId);
    });

  it("a 3-use invite admits exactly 3 of 10 simultaneous joiners",
    async () => {
      const {owner, groupId} = await newGroup();
      const {code} = await owner.call<{code: string}>("createInvite", {
        groupId,
        maxUses: 3,
      });
      const racers = await makeUsers(10);

      const results = await Promise.allSettled(
        racers.map((u) => u.call("joinGroup", {code}))
      );

      expect(fulfilled(results)).toHaveLength(3);
      expect((await adminDb.doc(`invites/${code}`).get()).get("uses")).toBe(3);
      await expectMemberCountConsistent(groupId);
    });

  it("the last seat in a full group goes to exactly one joiner", async () => {
    const {owner, groupId} = await newGroup();
    const {code} = await owner.call<{code: string}>("createInvite", {groupId});
    // Pretend 48 other people already joined: 49 of 50 seats taken.
    await adminDb.doc(`groups/${groupId}`).update({memberCount: 49});
    const racers = await makeUsers(5);

    const results = await Promise.allSettled(
      racers.map((u) => u.call("joinGroup", {code}))
    );

    expect(fulfilled(results)).toHaveLength(1);
    const group = await adminDb.doc(`groups/${groupId}`).get();
    expect(group.get("memberCount")).toBe(50);
  });

  it("one user double-tapping join is counted once", async () => {
    const {owner, groupId} = await newGroup();
    const {code} = await owner.call<{code: string}>("createInvite", {groupId});
    const [user] = await makeUsers(1);

    const results = await Promise.all(
      Array.from({length: 5}, () =>
        user.call<{alreadyMember: boolean}>("joinGroup", {code})
      )
    );

    expect(results.filter((r) => !r.alreadyMember)).toHaveLength(1);
    expect((await adminDb.doc(`invites/${code}`).get()).get("uses")).toBe(1);
    await expectMemberCountConsistent(groupId);
  });

  it("joins and removals interleaved keep memberCount exact", async () => {
    const {owner, groupId} = await newGroup();
    const {code} = await owner.call<{code: string}>("createInvite", {groupId});
    const first = await makeUsers(6);
    await Promise.all(first.map((u) => u.call("joinGroup", {code})));
    const second = await makeUsers(6);

    await Promise.allSettled([
      ...second.map((u) => u.call("joinGroup", {code})),
      ...first.map((u) =>
        owner.call("removeMember", {groupId, uid: u.uid})
      ),
      // Removing the same person twice at once must only count once.
      owner.call("removeMember", {groupId, uid: first[0].uid}),
    ]);

    await expectMemberCountConsistent(groupId);
    const group = await adminDb.doc(`groups/${groupId}`).get();
    expect(group.get("memberCount")).toBe(1 + second.length);
  });
});

/**
 * Creates a group with an owner and some members.
 * @param {number} n How many members to add.
 * @return {Promise<object>} The owner, members, group and invite code.
 */
async function groupWithMembers(n: number) {
  const {owner, groupId} = await newGroup();
  const {code} = await owner.call<{code: string}>("createInvite", {groupId});
  const members = await makeUsers(n);
  await Promise.all(members.map((u) => u.call("joinGroup", {code})));
  return {owner, groupId, code, members};
}

const ownersOf = async (groupId: string) =>
  (await adminDb
    .collection(`groups/${groupId}/members`)
    .where("role", "==", "owner")
    .get()).docs.map((d) => d.id);

describe("roles under contention", {timeout: 60_000}, () => {
  it("5 simultaneous ownership transfers leave exactly one owner",
    async () => {
      const {owner, groupId, members} = await groupWithMembers(5);

      const results = await Promise.allSettled(
        members.map((u) =>
          owner.call<{ownerUid: string}>("transferOwnership", {
            groupId,
            uid: u.uid,
          })
        )
      );

      const won = fulfilled(results);
      expect(won).toHaveLength(1);
      expect(new Set(rejectionCodes(results))).toEqual(
        new Set(["functions/permission-denied"])
      );
      expect(await ownersOf(groupId)).toEqual([won[0].value.ownerUid]);
    });

  it("a transfer racing the new owner leaving never orphans the group",
    async () => {
      // Either order is fine, so run several groups to see both.
      await Promise.all(Array.from({length: 4}, async () => {
        const {owner, groupId, members: [heir]} = await groupWithMembers(1);

        const results = await Promise.allSettled([
          owner.call("transferOwnership", {groupId, uid: heir.uid}),
          heir.call("leaveGroup", {groupId}),
        ]);

        expect(fulfilled(results)).toHaveLength(1);
        const transferred = results[0].status === "fulfilled";
        expect(await ownersOf(groupId)).toEqual([
          transferred ? heir.uid : owner.uid,
        ]);
        await expectMemberCountConsistent(groupId);
      }));
    });

  it("a removed member spamming their old invite stays out", async () => {
    const {owner, groupId, code, members: [target]} =
      await groupWithMembers(1);

    let removed = false;
    const removal = owner
      .call("removeMember", {groupId, uid: target.uid})
      .finally(() => {
        removed = true;
      });
    const spam = async () => {
      while (!removed) {
        await target.call("joinGroup", {code}).catch(() => undefined);
      }
      // One more try, now that the removal has definitely committed.
      return target.call("joinGroup", {code});
    };
    const attempts = await Promise.allSettled([spam(), spam(), spam()]);
    await removal;

    expect(rejectionCodes(attempts)).toEqual(
      Array(3).fill("functions/permission-denied")
    );
    const member = await adminDb
      .doc(`groups/${groupId}/members/${target.uid}`)
      .get();
    expect(member.exists).toBe(false);
    await expectMemberCountConsistent(groupId);
  });
});

describe("bucket list under contention", {timeout: 60_000}, () => {
  it("6 members completing one item at once log exactly one entry",
    async () => {
      const {owner, groupId} = await newGroup();
      const {code} = await owner.call<{code: string}>("createInvite", {
        groupId,
      });
      const friends = await makeUsers(5);
      await Promise.all(friends.map((u) => u.call("joinGroup", {code})));
      const {itemId} = await owner.call<{itemId: string}>("addBucketItem", {
        groupId,
        title: "Fountain hop",
      });

      const results = await Promise.all(
        [owner, ...friends].map((u) =>
          u.call<{alreadyCompleted: boolean}>("completeBucketItem", {
            groupId,
            itemId,
          })
        )
      );

      expect(results.filter((r) => !r.alreadyCompleted)).toHaveLength(1);
      const feed = await adminDb
        .collection(`groups/${groupId}/activity`)
        .where("itemId", "==", itemId)
        .where("type", "==", "item_completed")
        .get();
      expect(feed.size).toBe(1);
      const item = await adminDb
        .doc(`groups/${groupId}/items/${itemId}`)
        .get();
      expect(feed.docs[0].get("actorUid")).toBe(item.get("completedBy"));
    });

  it("concurrent adds all land, each with its own feed entry", async () => {
    const {owner, groupId} = await newGroup();
    const titles = Array.from({length: 10}, (_, i) => `Idea ${i}`);

    const added = await Promise.all(
      titles.map((title) =>
        owner.call<{itemId: string}>("addBucketItem", {groupId, title})
      )
    );

    const items = await adminDb.collection(`groups/${groupId}/items`).get();
    expect(items.size).toBe(10);
    const feed = await adminDb
      .collection(`groups/${groupId}/activity`)
      .where("type", "==", "item_added")
      .get();
    expect(new Set(feed.docs.map((d) => d.get("itemId")))).toEqual(
      new Set(added.map((a) => a.itemId))
    );
  });
});

describe("memories under contention", {timeout: 60_000}, () => {
  it("retrying createMemory in parallel makes one memory", async () => {
    const {owner, groupId} = await newGroup();
    const photoPath =
      `groups/${groupId}/uploads/${owner.uid}/${randomUUID()}.jpg`;
    await owner.upload(photoPath, new Uint8Array([1, 2, 3]), "image/jpeg");

    const results = await Promise.all(
      Array.from({length: 4}, () =>
        owner.call<{memoryId: string; alreadyExists: boolean}>(
          "createMemory",
          {groupId, photoPath}
        )
      )
    );

    expect(new Set(results.map((r) => r.memoryId)).size).toBe(1);
    expect(results.filter((r) => !r.alreadyExists)).toHaveLength(1);
    const feed = await adminDb
      .collection(`groups/${groupId}/activity`)
      .where("type", "==", "memory_added")
      .get();
    expect(feed.size).toBe(1);
  });
});
