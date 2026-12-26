# Backend

## Functions

| Function | Who can call it | What it does |
| --- | --- | --- |
| `createProfile` | any signed-in user | creates `users/{uid}`, never overwrites |
| `createGroup` | users with a profile | group + owner membership, atomically |
| `createInvite` | **owner**, admins | random 8-character code, 7-day expiry, optional `maxUses` |
| `requestToJoin` | users with a profile | uses a code to ask to join; checks expiry and uses in one transaction |
| `answerJoinRequest` | **owner**, admins | lets someone in or declines them; checks the group size, and only the first answer counts |
| `listInvites` | **owner**, admins | the codes that still work |
| `revokeInvite` | **owner**, admins | cancels a code |
| `removeMember` | **owner**, admins | removes someone with a lower role; old invite codes stop working for them, and the codes they made stop working for everyone |
| `setMemberRole` | group **owner** | makes a member an admin, or an admin a member |
| `transferOwnership` | group **owner** | hands the group over; the old owner becomes an admin, atomically |
| `leaveGroup` | members (the owner transfers first) | leaves the group; coming back takes a new invite |
| `addBucketItem` | members | shared or personal item, plus a feed entry |
| `completeBucketItem` | members (owner only for personal items) | marks it done and logs exactly one feed entry |
| `startPhotoUpload` | members | gives out a slot to upload one photo to |
| `createMemory` | members | turns an uploaded photo into a memory, plus a feed entry |
| `getPhotoUrls` | members | links to up to 30 photos, good for 10 minutes |

Full schema: [`data-model.md`](data-model.md).

## Design decisions

| Decision | Why | Tradeoff |
| --- | --- | --- |
| **Identity comes from the ID token, never from request data** | A client can put any uid in a request body. A verified token can't be forged. | None worth having. |
| **All writes in callable functions; rules are read-only** | Validation and authorization live in tested TypeScript, and rules stay small. | Function latency, and no offline writes. |
| **`groups/{id}/members/{uid}` is the single source of truth for access** | Functions (`requirePermission`), Firestore rules and Storage rules all check the same document. | Each rules check costs one document read. |
| **Roles map to permissions in one table** (`PERMISSIONS` in `membership.ts`) | All the permissions are in one place, so they're easy to read and test. | One more layer than checking the role directly. |
| **A code only lets you ask** (`requestToJoin`, then `answerJoinRequest`) | Codes get forwarded, so having one shouldn't be enough to see a group's photos. | Joining waits on a person. The invite's use is spent on the request, even if it's declined. |
| **The first answer to a request wins** | Two admins can answer at once. Accepting after a decline (or the other way around) is an error that names who answered, not a silent overwrite. | Changing your mind takes a new invite, or removing the person. |
| **Leaving and removals are saved** | Without this, someone who was removed could rejoin with an old code, or leave first to avoid being removed. A new invite still lets them ask again. | One extra read per join. They can ask again with someone else's newer code, but an admin has to let them in. |
| **An invite only works while whoever made it can still invite** | It's checked when the code is used, so removing or demoting someone turns off all their codes without having to find them. | One more read per join. If an admin leaves, codes they already shared stop working. |
| **Photo links expire** | Links from `getDownloadURL` never expire and skip the rules, so removed members could keep them. | The app has to ask for links, and one that was already given out works for up to 10 more minutes. |
| **Transactions for read-check-write** (join requests and answers, role changes, completions, memories) | Two clients racing can't both pass a check like `uses < maxUses`. Proven by concurrency tests. | Contention on hot docs: about 1 write/s per group doc. |
| **The change and its feed entry are written in the same transaction** | The activity feed can't miss or invent events. | Every feature has to remember to log. |
| **Idempotent operations** (ask to join twice, accept twice, complete twice, retry `createMemory`) | Mobile networks retry, and duplicate taps happen. | Callers check `alreadyAnswered` / `alreadyCompleted` / `alreadyExists`. |
| **`create()` and deterministic IDs** (uid, invite code, `sha256(photoPath)`) | Uniqueness is enforced by Firestore, not by "check then write". | IDs carry meaning, so changing the scheme means a migration. |
| **Daily limits per person** (5 groups, 20 invites, 100 items, 20 photos) | One account can't fill the database or run up the bill. The count is saved in the same transaction as the thing it counts. Photos skip the functions, so `storage.rules` only accepts an upload with a slot from `startPhotoUpload`. | One more read and write each time, and one more call per photo. Someone can still make more accounts, and reads aren't limited. |
| **Direct-to-Storage photo uploads** | Large files never pass through a function. | Abandoned uploads leave orphaned files, which need a cleanup job. |
| **Denormalized names and titles** (`firstName` on members, `itemTitle` in the feed) | Screens render with one query, because Firestore has no joins. | Renames need fan-out updates. |

## Tests

| Suite | What it proves |
| --- | --- |
| `*.unit.test.ts` | input validation, with no emulator needed |
| `profiles` / `groups` / `joinRequests` / `roles` / `limits` / `bucketList` / `memories` | each function through real HTTP calls with real ID tokens: auth, roles, validation, and happy paths |
| `firestore.rules` / `storage.rules` | what a malicious client could do by skipping our functions: it can't |
| `concurrency` | invariants hold when 5–10 clients hit the same documents at once. Workers are warmed up first so the calls really race |

The app has its own unit tests (`npm test`) and type check (`npm run typecheck`).

CI ([`.github/workflows/backend.yml`](../.github/workflows/backend.yml)) runs lint, type-checking and the full suite on every push and pull request that touches the backend.
