import {createHash, randomUUID} from "node:crypto";
import {getStorage} from "firebase-admin/storage";
import {FieldValue} from "firebase-admin/firestore";
import {HttpsError, onCall} from "firebase-functions/v2/https";
import {logActivity} from "./activity";
import {db} from "./admin";
import {countTowardsLimit} from "./limits";
import {runTransaction} from "./transactions";
import {memberRef, requirePermission} from "./membership";
import {
  optionalString,
  requireAuth,
  requireObject,
  requireString,
} from "./validation";

export const CAPTION_MAX = 200;

// groups/{groupId}/uploads/{uid}/{name}.{ext}, the only place storage.rules
// lets a member upload to.
const UPLOAD_PATH = new RegExp(
  "^groups/([^/]+)/uploads/([^/]+)/[A-Za-z0-9_-]{1,64}" +
    "\\.(jpe?g|png|webp|heic)$"
);

const EXTENSIONS = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
  ["image/heic", "heic"],
]);

/**
 * Gives the caller a place to upload one photo to.
 *
 * Photos go straight to Cloud Storage, and storage.rules can't count them. So
 * the counting happens here, and the rules only accept an upload that has a
 * slot. Files can't be overwritten, so one slot is one photo.
 */
export const startPhotoUpload = onCall(async (request) => {
  const uid = requireAuth(request.auth);
  const data = requireObject(request.data);
  const groupId = requireString(data, "groupId", 128);
  const contentType = requireString(data, "contentType", 50);
  const extension = EXTENSIONS.get(contentType);
  if (!extension) {
    throw new HttpsError(
      "invalid-argument",
      "Photos must be JPEG, PNG, WebP or HEIC."
    );
  }

  const fileName = `${randomUUID()}.${extension}`;
  await runTransaction(async (tx) => {
    await requirePermission(tx, groupId, uid, "content:write");
    await countTowardsLimit(tx, uid, "photos");
    tx.create(db.doc(`groups/${groupId}/uploadSlots/${fileName}`), {
      uid,
      createdAt: FieldValue.serverTimestamp(),
    });
  });
  return {photoPath: `groups/${groupId}/uploads/${uid}/${fileName}`};
});

/**
 * Turns an uploaded photo into a memory.
 *
 * Upload flow, in three steps:
 * 1. The app asks `startPhotoUpload` where to put the photo.
 * 2. It uploads the photo there, straight to Cloud Storage. storage.rules
 *    checks the slot, membership, file type and size, so big files never
 *    pass through a function.
 * 3. The app calls this function with the photo's path. We check the path
 *    is the caller's own upload in this group, confirm the file really
 *    exists and is an image, then write the memory and its feed entry in
 *    one transaction.
 *
 * The memory ID is derived from the photo path, so calling this twice for
 * the same upload (a retry) returns the same memory instead of a duplicate.
 */
export const createMemory = onCall(async (request) => {
  const uid = requireAuth(request.auth);
  const data = requireObject(request.data);
  const groupId = requireString(data, "groupId", 128);
  const photoPath = requireString(data, "photoPath", 300);
  const caption = optionalString(data, "caption", CAPTION_MAX);
  const itemId = optionalString(data, "itemId", 128);

  const match = UPLOAD_PATH.exec(photoPath);
  if (!match || match[1] !== groupId || match[2] !== uid) {
    throw new HttpsError(
      "invalid-argument",
      "photoPath must be your own upload in this group."
    );
  }

  const file = getStorage().bucket().file(photoPath);
  const [exists] = await file.exists();
  if (!exists) {
    throw new HttpsError("failed-precondition", "Upload the photo first.");
  }
  const [metadata] = await file.getMetadata();
  if (!String(metadata.contentType ?? "").startsWith("image/")) {
    throw new HttpsError("invalid-argument", "That file isn't an image.");
  }

  const memoryId = createHash("sha256")
    .update(photoPath)
    .digest("hex")
    .slice(0, 20);
  const memoryRef = db.doc(`groups/${groupId}/memories/${memoryId}`);

  return runTransaction(async (tx) => {
    const me = await requirePermission(tx, groupId, uid, "content:write");
    const existing = await tx.get(memoryRef);
    let itemTitle: string | null = null;
    if (itemId !== null) {
      const item = await tx.get(db.doc(`groups/${groupId}/items/${itemId}`));
      if (!item.exists) {
        throw new HttpsError("not-found", "Bucket list item not found.");
      }
      itemTitle = item.get("title") as string;
    }
    if (existing.exists) {
      return {memoryId, alreadyExists: true};
    }

    tx.create(memoryRef, {
      photoPath,
      caption,
      itemId,
      itemTitle,
      createdBy: uid,
      createdByName: me.firstName,
      createdAt: FieldValue.serverTimestamp(),
    });
    logActivity(tx, groupId, {
      type: "memory_added",
      actorUid: uid,
      actorName: me.firstName,
      itemId,
      itemTitle,
      memoryId,
    });
    return {memoryId, alreadyExists: false};
  });
});

/** How long a photo link works. Long enough to load a feed, not to share. */
export const PHOTO_URL_TTL_MS = 10 * 60 * 1000;
export const MAX_PHOTO_URLS = 30;

/**
 * Returns short-lived links to memory photos. Members only.
 *
 * storage.rules blocks reading photos directly, because the links that gives
 * out (`getDownloadURL`) never expire and skip the rules, so someone who was
 * removed could keep using them. Here membership is checked every time, and
 * a link that was already given out stops working after 10 minutes.
 *
 * Takes memory IDs instead of paths, so it can't be used to open any file.
 * Memories that don't exist are left out.
 */
export const getPhotoUrls = onCall(async (request) => {
  const uid = requireAuth(request.auth);
  const data = requireObject(request.data);
  const groupId = requireString(data, "groupId", 128);
  const memoryIds = parseMemoryIds(data.memoryIds);

  const [member, ...memories] = await db.getAll(
    memberRef(groupId, uid),
    ...memoryIds.map((id) => db.doc(`groups/${groupId}/memories/${id}`))
  );
  if (!member.exists) {
    throw new HttpsError("not-found", "Group not found.");
  }

  const expiresAt = Date.now() + PHOTO_URL_TTL_MS;
  const urls = await Promise.all(
    memories.filter((memory) => memory.exists).map(async (memory) => [
      memory.id,
      await photoUrl(
        memory.get("photoPath") as string,
        expiresAt,
        request.rawRequest.hostname
      ),
    ])
  );
  return {
    urls: Object.fromEntries(urls) as Record<string, string>,
    expiresAt: new Date(expiresAt).toISOString(),
  };
});

/**
 * Signs a link to one photo.
 *
 * The emulator has no key to sign with and doesn't check signatures, so
 * there we return a plain link. It uses the host the app called us on, so
 * it also works from a phone.
 * @param {string} path The photo's path in Cloud Storage.
 * @param {number} expires When the link stops working, in milliseconds.
 * @param {string} host The host name of the request.
 * @return {Promise<string>} The link.
 */
async function photoUrl(
  path: string,
  expires: number,
  host: string
): Promise<string> {
  const bucket = getStorage().bucket();
  const emulator = process.env.FIREBASE_STORAGE_EMULATOR_HOST;
  if (process.env.FUNCTIONS_EMULATOR === "true" && emulator) {
    const port = emulator.split(":").pop();
    return `http://${host}:${port}/${bucket.name}/${encodeURIComponent(path)}`;
  }
  const [url] = await bucket
    .file(path)
    .getSignedUrl({version: "v4", action: "read", expires});
  return url;
}

/**
 * Reads the list of memory IDs from the request.
 * @param {unknown} value The raw value.
 * @return {string[]} The IDs, without duplicates.
 */
function parseMemoryIds(value: unknown): string[] {
  const valid =
    Array.isArray(value) &&
    value.length >= 1 &&
    value.length <= MAX_PHOTO_URLS &&
    value.every((id) => typeof id === "string" && /^[0-9a-f]{20}$/.test(id));
  if (!valid) {
    throw new HttpsError(
      "invalid-argument",
      `memoryIds must be a list of 1 to ${MAX_PHOTO_URLS} memory IDs.`
    );
  }
  return [...new Set(value as string[])];
}
