# Cherry

Cherry has two clients in this repository:

- **Website:** the existing Vite + React app at the repository root. Keep its current deploy target and URL.
- **Mobile app:** a separate Expo + React Native app at [`apps/mobile`](apps/mobile). It is a native iOS and Android client that uses the existing Supabase project and database.

The two clients share backend data and authentication configuration, not UI code. Website changes do not replace or rebuild the mobile app. Mobile changes do not replace or rebuild the website.

## Repository layout

```text
.
├── src/                  # Website (React + Vite)
├── public/               # Website assets
├── supabase/             # Shared SQL migrations
├── functions/            # Existing backend functions
└── apps/mobile/          # Native client (Expo + React Native)
```

The mobile app currently includes Google OAuth, first-time client/companion profile setup, companion discovery, booking history, and profile/sign-out screens. It is a native starting point, not yet feature parity with all website areas (messaging, payments, safety, and provider management still need mobile implementations).

Audio and video calls use native WebRTC in the mobile app and WebRTC in the website. Mobile calls share the website's Supabase `calls` and `call_candidates` signaling tables, so both clients can call each other. The native WebRTC module is not available in Expo Go; install a Cherry development/preview build after changing native dependencies. Website calls require HTTPS (except localhost) and microphone/camera permission. The current peer connection config uses public STUN servers; some restrictive networks require a TURN relay service for calls to connect.

## Requirements

- Node.js compatible with the checked-in web project and Expo SDK 58.
- npm (the web project uses npm; the mobile project can also be run with Expo CLI through `npx`).
- For local iOS builds: macOS and Xcode.
- For local Android builds: Android Studio, Android SDK, and a configured emulator/device.
- For cloud builds and store submissions: an Expo account and EAS CLI. Apple Developer and Google Play developer accounts are needed to publish to their stores.

Expo SDK 58 currently pairs with React Native 0.88. See the [Expo SDK 58 release notes](https://expo.dev/changelog/sdk-58) and [Supabase’s Expo guide](https://docs.expo.dev/guides/using-supabase/).

## Website: run, build, deploy

From the repository root:

```sh
npm install
cp .env.example .env.local
# Edit .env.local with the website's Vite/Firebase/backend values.
npm run dev
```

The site is served at `http://localhost:3000`.

```sh
npm run lint       # TypeScript check
npm run build      # Production Vite build into dist/
npm run preview    # Preview the production build locally
```

To update the website, edit the root `src/`, `public/`, or website configuration, run the appropriate checks/build, then commit and push to the branch watched by the website host (currently Vercel). Vercel builds and deploys the website independently of the native app.

## Mobile app: configure and run

Install the mobile dependencies from the mobile app folder:

```sh
cd apps/mobile
npm install
cp .env.example .env.local
```

Set these public client values in `apps/mobile/.env.local`:

```dotenv
EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_OR_PUBLISHABLE_KEY
```

The anon/publishable key is designed for client apps and is protected by Supabase RLS. **Never put a Supabase service-role key, database password, or other server secret in `EXPO_PUBLIC_*` variables or in the mobile bundle.** The app reads/writes the existing `users`, `providers`, and `bookings` tables; policies on those tables must permit the intended operations.

Start Expo:

```sh
npm run start
```

Use Expo Go for ordinary UI work if the installed Expo Go client supports SDK 58. Google OAuth uses the `cherry://` app scheme, which Expo Go does not register; sign-in must be tested in a Cherry development build. Useful alternatives:

```sh
npm run android      # Local Android build/install (Android SDK required)
npm run ios          # Local iOS build/install (macOS + Xcode required)
npm run web          # Optional Expo web target for development
npm run typecheck
```

You can also run the common commands from the repository root:

```sh
npm run mobile:dev
npm run mobile:android
npm run mobile:ios
```

### Google sign-in

On Android and iOS, Cherry uses Google’s native account picker and sends the returned ID token directly to Supabase. This stays in the app and does not redirect native Google sign-in to Vercel. The website continues to use its existing Google OAuth redirect flow.

1. In **Google Cloud Console → Google Auth Platform → Clients**, create or keep a **Web application** client. Add its client ID to `apps/mobile/.env` as `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` and to the EAS `preview` environment for cloud APK builds. Configure the same Google client in **Supabase → Authentication → Providers → Google**.
2. Create an **Android** OAuth client in the same Google Cloud project, with package `com.cherrykenya.app` and the SHA-1 signing certificate used by the installed APK. For an EAS build, get the fingerprint with `npx eas-cli credentials --platform android` and make sure it matches the build profile's keystore. Add separate Android clients/fingerprints for any other signing keys you use (local debug or Play App Signing). The native sign-in SDK uses the Web client ID for the ID token; Google matches the Android client against the installed app's package and signing fingerprint. `DEVELOPER_ERROR` / code 10 means those Google-side values do not match.
3. For iOS, also set `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`; `apps/mobile/app.config.js` registers its reversed client ID as the required URL scheme.
4. Rebuild and install the native app after adding the Google sign-in package/config. The `cherry://auth/callback` redirect remains in Supabase for email confirmation links; it is not used by native Google sign-in.

The mobile app uses the same Supabase data as the website. Keep row-level security enabled and validate each mobile query under the signed-in user role. Do not add broad policies just to make a screen load.

### Mobile permissions and text and call notifications

Cherry requests access when the feature needs it: location when the user asks for live location, microphone when starting or answering an audio call, and microphone plus camera for video calls. Photo uploads use the system photo picker. The OS prompts are native on iOS and Android, and a denied permission can be changed later in the device's Settings.

The app requests notification permission after sign-in/onboarding. New chat messages are sent as native push alerts with the sender name and a message preview; tapping an alert opens that conversation. Incoming calls and call status changes are sent as native push alerts, and incoming call alerts include the conversation so the app can show its call controls. To enable delivery:

1. Apply [`supabase/migrations/20261214_mobile_push_notifications.sql`](supabase/migrations/20261214_mobile_push_notifications.sql) to the Supabase project after the base Cherry schema. It creates the RLS-protected device-token table and the text-message push trigger.
2. Apply [`supabase/migrations/20261217_mobile_call_push_notifications.sql`](supabase/migrations/20261217_mobile_call_push_notifications.sql) after the push-token migration. It adds push alerts for incoming calls and call status changes.
3. Configure Android FCM v1 and Apple APNs credentials for the EAS project (`eas credentials`). Expo's push service needs those platform credentials to deliver alerts to installed builds.
4. Build and install a new Cherry development or preview build. Native notification config and push notifications are not available from Expo Go; a physical phone is recommended for end-to-end push testing.

The notification preview is visible on the device lock screen, like a typical messaging app. Users can turn notifications off in the operating system's Cherry notification settings.

## Build and release the mobile app

The EAS build profiles are in `apps/mobile/eas.json`. From `apps/mobile`:

```sh
npx eas-cli login
npx eas-cli build:configure       # One-time project setup; commit the generated project ID/config changes.
npm run build:apk                 # Internal Android APK for direct install/testing
npm run build:android             # Android production build for Google Play
npm run build:ios                 # iOS production build (EAS cloud build works from non-macOS hosts)
```

Before a cloud APK build, configure `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` in the Expo project's `preview` environment. The public Google Web Client ID is set in the `env` sections of `apps/mobile/eas.json` and in local `apps/mobile/.env`; update both if Google issues a replacement. These values are embedded in the app; never add a service-role key. The `preview` and `development` Android profiles explicitly output APKs. EAS provides a build page/link to download the APK when the build finishes; open that link on an Android phone to install it.

For internal QA on iOS, build the `preview` profile:

```sh
npx eas-cli build --profile preview --platform ios
```

After store builds are reviewed, submit them through EAS or the relevant store console:

```sh
npx eas-cli submit --platform android --profile production
npx eas-cli submit --platform ios --profile production
```

Store distribution needs the corresponding Play Console/App Store Connect credentials and app records. First release requires store review; this repository does not publish automatically.

## Updating both clients

| Change | Website action | Mobile action |
| --- | --- | --- |
| Website UI/CSS | Change root `src/`, build, push; Vercel deploys the site. | No mobile release. |
| Native screen or mobile JS/assets | No website release. | Change `apps/mobile/`, run on device, build/submit a new binary or publish an EAS Update. |
| Shared Supabase SQL/schema/RLS | Apply the migration to the correct Supabase environment and deploy site if needed. | Check mobile queries/policies too; data/schema changes are immediately shared. |
| Shared backend function | Deploy the function/backend service. | Both clients use the updated backend behavior; verify both. |
| Native permissions, app identifier, plugins, SDK, or native dependency | No website release. | Requires a new iOS/Android binary and store distribution; an OTA update cannot change native code/config. |

For JavaScript-only mobile changes, publish an over-the-air update to the matching EAS channel after QA:

```sh
npm run update:preview
npm run update:production
```

Use OTA updates only when they are compatible with the binary/runtime already installed by users. Native dependency/config changes need a new EAS build and store release. Review [EAS Update](https://docs.expo.dev/eas-update/introduction/) and [EAS Build](https://docs.expo.dev/build/introduction/) before setting up production channels and credentials.

## Shared changes and environments

- SQL migrations under `supabase/migrations/` affect the shared backend, not just one client. Apply them deliberately to development/staging/production and commit migration files.
- Prefer separate Supabase projects for development and production. Set the website’s Vite variables and the mobile app’s `EXPO_PUBLIC_*` variables per environment.
- Database migrations and RLS policy changes are not delivered through Vercel or EAS. Apply them to Supabase separately and verify both clients after deployment.
- Images copied into `apps/mobile/assets/` are mobile-specific bundled assets. The website continues to use `public/`.
- Keep secrets in backend/server environments. Public client keys are not substitutes for RLS.

## Useful references

- [Expo SDK 58](https://expo.dev/sdk/58)
- [Expo + Supabase guide](https://docs.expo.dev/guides/using-supabase/)
- [Supabase native mobile deep linking](https://supabase.com/docs/guides/auth/native-mobile-deep-linking)
- [Supabase Google sign-in](https://supabase.com/docs/guides/auth/social-login/auth-google?platform=react-native)
- [EAS Build](https://docs.expo.dev/build/introduction/)
- [EAS Update](https://docs.expo.dev/eas-update/introduction/)
