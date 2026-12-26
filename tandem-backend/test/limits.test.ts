import {afterAll, beforeAll, describe, expect, it} from "vitest";
import {adminDb, newUserWithProfile, TestUser} from "./helpers";

describe("daily limits", () => {
  let owner: TestUser;
  let groupId: string;
  beforeAll(async () => {
    owner = await newUserWithProfile("Olivia");
    ({groupId} = await owner.call<{groupId: string}>("createGroup", {
      name: "Limits",
    }));
  });
  afterAll(() => owner.close());

  const usage = () => adminDb.doc(`usage/${owner.uid}`);
  const today = () => new Date().toISOString().slice(0, 10);

  // Written by hand and not imported, so changing a limit is on purpose.
  it.each([
    ["groups", 5, "createGroup", {name: "One more"}],
    ["invites", 20, "createInvite", {}],
    ["items", 100, "addBucketItem", {title: "One more"}],
    ["photos", 20, "startPhotoUpload", {contentType: "image/jpeg"}],
  ])("stops at the limit for %s", async (kind, limit, name, data) => {
    await usage().set({day: today(), [kind]: limit - 1});
    await owner.call(name, {groupId, ...data});
    expect((await usage().get()).get(kind)).toBe(limit);

    await expect(owner.call(name, {groupId, ...data}))
      .rejects.toMatchObject({code: "functions/resource-exhausted"});
    await expect(owner.call(name, {groupId, ...data}))
      .rejects.toThrow(`You can only add ${limit} ${kind} a day.`);
  });

  it("starts over the next day", async () => {
    await usage().set({day: "2020-01-01", items: 100, photos: 20});
    await owner.call("addBucketItem", {groupId, title: "New day"});
    expect((await usage().get()).data()).toEqual({day: today(), items: 1});
  });

  it("doesn't count things that weren't made", async () => {
    await usage().set({day: today(), items: 3});
    await expect(owner.call("addBucketItem", {groupId: "nope", title: "X"}))
      .rejects.toMatchObject({code: "functions/not-found"});
    expect((await usage().get()).get("items")).toBe(3);
  });
});
