# Deploying

You need a Firebase project on the Blaze plan with email/password sign-in, Firestore and Storage turned on.

1. Put the web app's config in `.env.local` (see [`.env.example`](../.env.example)). Without it, the build talks to the local emulators.
2. Let the functions sign photo links, by giving their service account the Service Account Token Creator role on itself:

   ```bash
   SA="$(gcloud projects describe PROJECT_ID --format='value(projectNumber)')-compute@developer.gserviceaccount.com"
   gcloud iam service-accounts add-iam-policy-binding "$SA" --project PROJECT_ID \
     --member="serviceAccount:$SA" --role=roles/iam.serviceAccountTokenCreator
   ```

3. Set a [spend cap on Cloud Functions and a budget alert](https://firebase.google.com/docs/projects/billing/avoid-surprise-bills). The cap pauses the functions, so nothing new gets written. Firestore and Storage don't have caps, only alerts.
4. Deploy the functions, rules, indexes and web app:

   ```bash
   firebase deploy --project PROJECT_ID
   ```
