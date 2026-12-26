<img src="docs/images/banner.png" alt="Tandem. One bucket list for you and your friends.">

[![Backend](https://github.com/rhasanein/tandem-backend/actions/workflows/backend.yml/badge.svg)](https://github.com/rhasanein/tandem-backend/actions/workflows/backend.yml)
[![App](https://github.com/rhasanein/tandem-backend/actions/workflows/app.yml/badge.svg)](https://github.com/rhasanein/tandem-backend/actions/workflows/app.yml)

Tandem helps a small group of college friends make the most of their time together. They keep one bucket list, check things off, and save a photo of each one.

React Native + Expo, on a Firebase backend in TypeScript.

![Two phones side by side. Olivia lets Mia into the group, then Mia finishes something on the list and adds a photo, and it shows up on Olivia's phone.](docs/images/demo.gif)

| Home | Bucket list | Letting people in |
| --- | --- | --- |
| <img src="docs/images/home.png" width="260" alt="Home, with one circle for each thing on the list. The 4 finished ones show their photo and who did it."> | <img src="docs/images/bucket-list.png" width="260" alt="The shared list, with what's left on top and what's done below."> | <img src="docs/images/join-request.png" width="260" alt="The group's members, with Mia waiting to be let in."> |

Everyone in a group gets one of the six colors in the logo. Everything on the list is an empty circle until someone finishes it. Then it fills in with their color, and their photo.

## How it works

```mermaid
flowchart LR
  subgraph Phone["React Native app"]
    UI[Screens]
  end

  subgraph Firebase
    Auth[Firebase Auth]
    Fn["Cloud Functions<br/>(callable, Admin SDK)"]
    FS[(Firestore)]
    GCS[(Cloud Storage)]
    FR{{firestore.rules}}
    SR{{storage.rules}}
  end

  UI -- "sign up / sign in" --> Auth
  UI -- "writes: createProfile, createGroup,<br/>requestToJoin, completeBucketItem, ..." --> Fn
  Fn -- "verified uid from ID token" --> Auth
  Fn -- "transactions" --> FS
  Fn -- "check upload exists" --> GCS
  UI -- "reads (members only)" --> FR --> FS
  UI -- "photo upload" --> SR --> GCS
  UI -- "photo download (links from getPhotoUrls)" --> GCS
  SR -. "membership check" .-> FS
```

**Writes go through functions, reads go straight to Firestore.** Every
mutation is a callable Cloud Function that verifies the caller's ID token,
validates input, checks their role, and writes in a transaction. Clients
read directly from Firestore, and the security rules only allow members of a
group to see that group's data. Photos are the one direct client write: they
upload straight to Storage, guarded by `storage.rules`. To see them, the app
asks `getPhotoUrls` for links that expire.

### What was hard

- **Two people doing the same thing at once.** Two admins can answer the same request, and ten friends can use the last spot on an invite. Each change reads, checks and writes in one transaction, so only one wins. The [concurrency tests](tandem-backend/test/concurrency.test.ts) race up to 10 real clients to check.
- **Keeping people out after they're removed.** Old invites stop working for them, codes they made stop working for everyone, and photo links expire after 10 minutes.
- **Counting photos that skip the backend.** Photos go straight to storage, so each one needs a slot from a function first. That's where the daily limit is checked.

More in [`docs/backend.md`](docs/backend.md): every function, the design decisions with their tradeoffs, and what each test suite covers. The database is in [`docs/data-model.md`](docs/data-model.md).

## Run it

You need Node 22, Java 21+ and `firebase-tools` installed globally. You don't need a Firebase project, because the app uses the local emulators by default.

```bash
npm ci
npm --prefix tandem-backend ci
npm --prefix tandem-backend run build
firebase emulators:start --project demo-tandem    # terminal 1
npm run web                                       # terminal 2, or: npm run ios
```

Open a second browser window to join your own group as someone else. To use a phone or a real project, see [`.env.example`](.env.example) and [`docs/deploying.md`](docs/deploying.md).

```bash
npm test                                          # app
npm --prefix tandem-backend test                  # backend, starts the emulators by itself
npm --prefix tandem-backend run test:rules        # only the security rules
npm --prefix tandem-backend run test:concurrency  # only the race conditions
```

## Origin

This continues [StevenLe2012/tandem](https://github.com/StevenLe2012/tandem), the React Native app our team built from [this Figma design](https://www.figma.com/design/rt0gEEW3a0dtWleSUUn796/Tandem--UI?node-id=0-1&t=G7WktxHOkXiFKwqz-1). It has the full commit history, and the original commits keep their authors. The backend, security rules, tests, CI and the current design are my extension of it.
