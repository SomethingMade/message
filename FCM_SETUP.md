# Web push / Firebase Cloud Messaging

This repository now includes opt-in browser token registration, a background handler in the app's existing service worker, and Realtime Database-triggered Cloud Functions for direct and group messages. Notification text is deliberately generic; message content is never sent in the push payload.

## One-time Firebase setup

1. In Firebase Console for `newstart-64c43`, enable Firebase Cloud Messaging and create/enable a Web Push certificate (VAPID key). The app uses Firebase's default web-push key unless a custom public key is supplied in the page head as `<meta name="fcm-vapid-key" content="YOUR_PUBLIC_VAPID_KEY">`.
2. Ensure the project is on a plan that supports Cloud Functions and that the Realtime Database is in `us-central1` (the configured default RTDB URL). Functions deploy on Node.js 22; if the database region differs, change the region in `functions/index.js` before deployment.
3. Install the Firebase CLI and authenticate with a project maintainer account. Then run:

   ```sh
   npm install --prefix functions
   firebase deploy --project newstart-64c43 --only database,functions
   ```

4. In Haba Web, sign in and open **Settings → Notifications → Background alerts**. Allow notifications in the browser prompt. The browser token is stored at `haba_fcm_tokens/<uid>/<sha256-token>`; only that account can read or write its registrations. The Admin SDK function can read tokens and removes invalid ones after delivery failures.

The functions listen to `haba_user_chats/<recipient>/<sender>` and `haba_groups/<groupId>`. New direct-chat writes include `lastMessageId`; group message metadata likewise tracks its latest message id. Deploy database rules along with functions so FCM tokens remain private. Browser push requires HTTPS (or localhost for development) and is not supported in every browser/private-browsing mode.
