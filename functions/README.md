# Private chat media function

The `chatMedia` HTTPS function validates a verified Firebase ID token and checks the caller against the conversation document in the app's named Firestore database before uploading or issuing a short-lived download URL. Client access to Firebase Storage is denied; the function uses the Admin SDK.

Uploads are limited to JPEG, PNG, WebP, WebM, or MP4 files (10 MB per image, 25 MB per video note), with file-signature checks and per-user hourly rate limits. Download URLs expire after two minutes.

The function is configured for `us-central1` and the Firebase project/storage bucket used by the app. Before deploying, ensure the project has Cloud Functions enabled, billing configured as required by Firebase, and the function runtime service account can read the named Firestore database, read/write the default Storage bucket, and sign URLs (`roles/iam.serviceAccountTokenCreator`). Deploy the function together with the configured Firestore and Storage rules; do not enable direct client access to the media bucket.

From the repository root, deploy the backend and its rules with:

```sh
firebase deploy --only functions:chatMedia,firestore:rules,firestore:indexes,storage
```

`VITE_CHAT_MEDIA_FUNCTION_URL` may be set in a local `.env.local` file to point the app at a Functions Emulator endpoint. The app otherwise uses the deployed `us-central1` function URL for its configured Firebase project.
