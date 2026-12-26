# Tandem data model

Firestore is a document database. Every path below is a collection or a
document. All writes go through Cloud Functions (`tandem-backend/src`), so the
security rules in `firestore.rules` only grant the reads the app makes
directly.

## users/{uid}

One profile per Firebase Auth user. The document ID **is** the Auth uid.

| Field             | Type              | Required | Rules                                                     |
| ----------------- | ----------------- | -------- | --------------------------------------------------------- |
| `firstName`       | string            | yes      | trimmed, 1–50 chars                                       |
| `instagramHandle` | string \| null    | no       | leading `@` removed, lowercased, `[a-z0-9._]`, max 30     |
| `photoPath`       | string \| null    | no       | Storage path, set later (null on create)                  |
| `createdAt`       | timestamp         | yes      | server time                                               |
| `updatedAt`       | timestamp         | yes      | server time                                               |

**Written by:** `createProfile` only. **Read by:** the owner.

Why these choices:

- **uid as the document ID.** "One profile per user" becomes a property of
  the path, not something code has to check. Looking up a profile is a direct
  read with no query.
- **`create()` instead of `set()`.** `create()` fails if the document exists,
  and Firestore checks that atomically. A second call, even one racing the
  first, can't overwrite an existing profile.
- **Server timestamps.** `FieldValue.serverTimestamp()` is filled in by
  Firestore, so a client with a wrong (or faked) clock can't change them.
- **Absent optional values are stored as `null`.** Every profile has the same
  shape, which keeps reads in the app simple.

## usage/{uid}

How much someone has made today, for the daily limits in `limits.ts`.

| Field     | Type   | Notes                                    |
| --------- | ------ | ---------------------------------------- |
| `day`     | string | like `2026-01-31`, in UTC. The counts start over when it changes |
| `groups`, `invites`, `items`, `photos` | number | missing means 0 |

**Written by:** `createGroup`, `createInvite`, `addBucketItem`,
`startPhotoUpload`, in the same transaction as what they make. **Read by:**
functions only.

## groups/{groupId}

| Field         | Type      | Rules                                       |
| ------------- | --------- | ------------------------------------------- |
| `name`        | string    | trimmed, 1–60 chars                         |
| `createdBy`   | uid       | the caller of `createGroup`                 |
| `createdAt`   | timestamp | server time                                 |
| `memberCount` | number    | kept in sync in the same transaction as joins and removals, max 50 |

**Written by:** `createGroup`, `answerJoinRequest`, `removeMember`, `leaveGroup`.
**Read by:** members.

### groups/{groupId}/members/{uid}

| Field       | Type                    | Notes                                         |
| ----------- | ----------------------- | --------------------------------------------- |
| `uid`       | string                  | duplicated from the doc ID so collection-group queries can filter on it |
| `firstName` | string                  | copied from the profile at join time          |
| `role`      | `"owner"` \| `"admin"` \| `"member"` | exactly one owner per group     |
| `joinedAt`  | timestamp               | server time                                   |

This document is the **single source of truth for access**. Functions check
it with `requirePermission()` and security rules check it with `exists()`.

- **Why a subcollection and not a `memberIds` array on the group?** Roles
  and join dates need a place to live, and a doc per member scales without
  rewriting the whole group on every join. "Which groups am I in?" is a
  collection-group query: `collectionGroup("members").where("uid", "==", me)`.
- **Why copy `firstName`?** Profiles are private to their owner. Copying the
  name onto the member doc lets friends see who is in the group without
  opening up every profile. If someone renames themselves, a later
  `updateProfile` would update these copies.

| Action                         | owner | admin             | member |
| ------------------------------ | ----- | ----------------- | ------ |
| add and complete items, memories | yes | yes               | yes    |
| create, list and cancel invites | yes  | yes               | no     |
| answer join requests           | yes   | yes               | no     |
| remove people                  | yes   | plain members only | no    |
| change roles                   | yes   | no                | no     |
| transfer ownership             | yes   | no                | no     |
| leave                          | after transferring | yes  | yes    |

**A group always has exactly one owner.** The owner can't leave or be removed.
They have to use `transferOwnership` first, which changes both roles in one
transaction.

### groups/{groupId}/joinRequests/{uid}

Someone asking to join. The document ID is their uid, so nobody can have two
requests in one group. Asking again later replaces the old one.

| Field            | Type              | Notes                                  |
| ---------------- | ----------------- | -------------------------------------- |
| `uid`            | string            | duplicated from the doc ID, like on members |
| `firstName`      | string            | copied, because profiles are private   |
| `groupName`      | string            | copied, because they can't read the group yet |
| `status`         | `"pending"` \| `"accepted"` \| `"declined"` |             |
| `createdAt`      | timestamp         | server time                            |
| `answeredBy`     | uid \| null       | the owner or admin who answered        |
| `answeredByName` | string \| null    | copied for the "already answered" error |
| `answeredAt`     | timestamp \| null | server time                            |

**Written by:** `requestToJoin`, `answerJoinRequest`. **Read by:** the owner,
admins, and the person who asked.

Accepting writes the member document, `memberCount` and the answer in one
transaction. If two admins answer at once, the second one sees the first
answer: agreeing is a no-op, and disagreeing is an error. After a decline, only
an invite created after `answeredAt` works.

### groups/{groupId}/removals/{uid}

| Field       | Type      | Notes                              |
| ----------- | --------- | ---------------------------------- |
| `removedBy` | uid       | the owner or admin who removed them, or their own uid if they left |
| `removedAt` | timestamp | server time                        |

**Written by:** `removeMember`, `leaveGroup`. **Read by:** functions only.
`requestToJoin` rejects someone who left or was removed if the invite was created before `removedAt`. A newer
invite works, so they can ask to come back.

## invites/{code}

| Field       | Type          | Notes                                    |
| ----------- | ------------- | ---------------------------------------- |
| `groupId`   | string        | group the code asks to join              |
| `createdBy` | uid           | the owner or an admin                    |
| `createdAt` | timestamp     | server time                              |
| `expiresAt` | timestamp     | 7 days after creation                    |
| `maxUses`   | number \| null | null = unlimited                        |
| `uses`      | number        | incremented when someone asks to join    |
| `revokedAt` | timestamp \| null | set by `revokeInvite`, with `revokedBy` |

A code also stops working if whoever made it leaves, is removed, or can't
invite anymore. `requestToJoin` checks their member document. Requests already
sent with the code stay open.

**Written and read by functions only.** Clients never read invites, so codes
can't be listed. The code is the document ID: joining is a direct lookup, and
`create()` guarantees that codes are unique.

## groups/{groupId}/items/{itemId}

A bucket-list item. `ownerUid: null` means it's on the shared list.
Otherwise it's on that member's personal list, which the whole group can see.

| Field         | Type             | Notes                                   |
| ------------- | ---------------- | --------------------------------------- |
| `title`       | string           | trimmed, 1–100 chars                    |
| `ownerUid`    | uid \| null      | null = shared                           |
| `createdBy`   | uid              |                                         |
| `createdAt`   | timestamp        | server time                             |
| `completed`   | boolean          |                                         |
| `completedBy` | uid \| null      | who tapped "done"                       |
| `completedAt` | timestamp \| null | server time                            |

**Written by:** `addBucketItem`, `completeBucketItem`. **Read by:** members.
Personal items can only be completed by their owner.

## groups/{groupId}/activity/{activityId}

An append-only feed of what happened in the group.

| Field       | Type                                | Notes                    |
| ----------- | ----------------------------------- | ------------------------ |
| `type`      | `"item_added"` \| `"item_completed"` | more types later (memories) |
| `actorUid`  | uid                                 |                          |
| `actorName` | string                              | copied so the feed renders without extra reads |
| `itemId`    | string                              |                          |
| `itemTitle` | string                              | copied for the same reason |
| `createdAt` | timestamp                           | server time              |

Each entry is written **in the same transaction** as the change it
describes. A crash can't leave a completed item without its feed entry, and
two people completing the same item at once produce exactly one entry.

## groups/{groupId}/memories/{memoryId}

A photo memory. The image lives in Cloud Storage. This document is its
metadata.

| Field           | Type            | Notes                                           |
| --------------- | --------------- | ----------------------------------------------- |
| `photoPath`     | string          | `groups/{groupId}/uploads/{uid}/{name}.jpg`     |
| `caption`       | string \| null  | trimmed, max 200                                |
| `itemId`        | string \| null  | the bucket-list item it's a memory of           |
| `itemTitle`     | string \| null  | copied for display                              |
| `createdBy`     | uid             |                                                 |
| `createdByName` | string          | copied for display                              |
| `createdAt`     | timestamp       | server time                                     |

`memoryId` is the first 20 hex characters of `sha256(photoPath)`, so one
upload can only ever become one memory, and retries are safe.

### groups/{groupId}/uploadSlots/{file}

Lets one person (`uid`) upload one photo with this file name. `createdAt` is
server time.

**Written by:** `startPhotoUpload`. **Read by:** `storage.rules`.

### Cloud Storage: groups/{groupId}/uploads/{uid}/{file}

Uploaded straight from the app (no function in the middle). `storage.rules`
allows it only if the uploader is a group member (checked against the
Firestore member doc), the folder is their own, there's an upload slot for the file, the file is an image under
10 MB, and nothing is stored at that path yet. Nobody can read, overwrite or
delete directly. Members get links from `getPhotoUrls`, which stop working after
10 minutes.
