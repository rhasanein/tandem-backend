import {randomUUID} from "node:crypto";
import {afterAll, beforeAll, describe, expect, it} from "vitest";
import {
  adminDb,
  join,
  newUserWithProfile,
  PHOTO,
  TestUser,
  uploadPhoto,
} from "./helpers";

describe("memories", () => {
  let owner: TestUser;
  let friend: TestUser;
  let outsider: TestUser;
  let groupId: string;

  beforeAll(async () => {
    [owner, friend, outsider] = await Promise.all([
      newUserWithProfile("Olivia"),
      newUserWithProfile("Farah"),
      newUserWithProfile("Eve"),
    ]);
    ({groupId} = await owner.call<{groupId: string}>("createGroup", {
      name: "Trip",
    }));
    const {code} = await owner.call<{code: string}>("createInvite", {groupId});
    await join(friend, code, owner);
  });
  afterAll(() =>
    Promise.all([owner.close(), friend.close(), outsider.close()])
  );

  const pathFor = (user: TestUser) =>
    `groups/${groupId}/uploads/${user.uid}/${randomUUID()}.jpg`;

  it("uploads a photo and creates a memory linked to an item", async () => {
    const {itemId} = await owner.call<{itemId: string}>("addBucketItem", {
      groupId,
      title: "Hike the Dish",
    });
    const photoPath = await uploadPhoto(friend, groupId);

    const result = await friend.call<{memoryId: string}>("createMemory", {
      groupId,
      photoPath,
      caption: "Hiked the Dish!",
      itemId,
    });

    const memory = await adminDb
      .doc(`groups/${groupId}/memories/${result.memoryId}`)
      .get();
    expect(memory.data()).toMatchObject({
      photoPath,
      caption: "Hiked the Dish!",
      itemId,
      itemTitle: "Hike the Dish",
      createdBy: friend.uid,
      createdByName: "Farah",
    });
    const feed = await adminDb
      .collection(`groups/${groupId}/activity`)
      .where("memoryId", "==", result.memoryId)
      .get();
    expect(feed.docs.map((d) => d.get("type"))).toEqual(["memory_added"]);
  });

  it("is idempotent for the same upload", async () => {
    const photoPath = await uploadPhoto(owner, groupId);
    const first = await owner.call<{memoryId: string}>("createMemory", {
      groupId,
      photoPath,
    });
    const second = await owner.call("createMemory", {groupId, photoPath});
    expect(second).toEqual({memoryId: first.memoryId, alreadyExists: true});
  });

  it("requires the photo to be uploaded first", async () => {
    await expect(
      owner.call("createMemory", {groupId, photoPath: pathFor(owner)})
    ).rejects.toMatchObject({code: "functions/failed-precondition"});
  });

  it("won't attach someone else's upload", async () => {
    const photoPath = await uploadPhoto(owner, groupId);
    await expect(
      friend.call("createMemory", {groupId, photoPath})
    ).rejects.toMatchObject({code: "functions/invalid-argument"});
  });

  it("blocks outsiders at the storage rules and in the function", async () => {
    const photoPath = pathFor(outsider);
    await expect(
      outsider.upload(photoPath, PHOTO, "image/jpeg")
    ).rejects.toMatchObject({code: "storage/unauthorized"});
    await expect(
      outsider.call("createMemory", {groupId, photoPath})
    ).rejects.toBeTruthy();
  });

  it("only gives upload slots to members, for photos", async () => {
    await expect(
      outsider.call("startPhotoUpload", {groupId, contentType: "image/jpeg"})
    ).rejects.toMatchObject({code: "functions/not-found"});
    for (const contentType of ["image/svg+xml", "constructor"]) {
      await expect(friend.call("startPhotoUpload", {groupId, contentType}))
        .rejects.toMatchObject({code: "functions/invalid-argument"});
    }
  });

  it("rejects non-images at upload time", async () => {
    const {photoPath} = await friend.call<{photoPath: string}>(
      "startPhotoUpload",
      {groupId, contentType: "image/jpeg"}
    );
    await expect(
      friend.upload(photoPath, PHOTO, "application/pdf")
    ).rejects.toMatchObject({code: "storage/unauthorized"});
  });

  it("gives members photo links until they're removed", async () => {
    const guest = await newUserWithProfile("Gus");
    const {code} = await owner.call<{code: string}>("createInvite", {groupId});
    await join(guest, code, owner);
    const photoPath = await uploadPhoto(owner, groupId);
    const {memoryId} = await owner.call<{memoryId: string}>("createMemory", {
      groupId,
      photoPath,
    });
    const missing = "0".repeat(20);
    const request = {groupId, memoryIds: [memoryId, missing]};

    const {urls, expiresAt} = await guest.call<{
      urls: Record<string, string>;
      expiresAt: string;
    }>("getPhotoUrls", request);
    expect(Object.keys(urls)).toEqual([memoryId]);
    const response = await fetch(urls[memoryId]);
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(PHOTO);
    const minutes = (Date.parse(expiresAt) - Date.now()) / 60_000;
    expect(minutes).toBeGreaterThan(8);
    expect(minutes).toBeLessThanOrEqual(10.1);

    await owner.call("removeMember", {groupId, uid: guest.uid});
    await expect(guest.call("getPhotoUrls", request))
      .rejects.toMatchObject({code: "functions/not-found"});
    await guest.close();
  });

  it("rejects bad lists of memory IDs", async () => {
    const id = "a".repeat(20);
    for (const memoryIds of [undefined, [], ["a/b"], Array(31).fill(id)]) {
      await expect(owner.call("getPhotoUrls", {groupId, memoryIds}))
        .rejects.toMatchObject({code: "functions/invalid-argument"});
    }
  });
});
