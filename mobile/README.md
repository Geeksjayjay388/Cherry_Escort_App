# Cherry Mobile (Expo React Native)

Native iOS & Android companion marketplace app for **Cherry (18+ Kenya)**, backed by the same Supabase database, Realtime channels, Storage buckets, and Cherry Escrow workflows as the web application.

## Prerequisites

- Node.js 18+
- Expo Go on iOS/Android (for local testing) or EAS CLI (`npm install -g eas-cli`) for APK/AAB/IPA builds
- Your Supabase project URL and public anon key

## 1. Configure Environment Variables

```bash
cd mobile
cp .env.example .env
```

Edit `mobile/.env` and set:

```env
EXPO_PUBLIC_SUPABASE_URL="https://YOUR_PROJECT_REF.supabase.co"
EXPO_PUBLIC_SUPABASE_ANON_KEY="YOUR_SUPABASE_ANON_KEY"
```

## 2. Configure Supabase Auth Redirect URLs

In **Supabase Dashboard → Authentication → URL Configuration → Redirect URLs**, add:

- `cherry://auth/callback` (for standalone Android/iOS builds)
- Your local Expo Go redirect URI (e.g. `exp://<YOUR_LAN_IP>:8081/--/auth/callback`) if testing Google OAuth inside Expo Go

Email/Password sign-in and sign-up work immediately without redirect configuration.

## 3. Install & Run Locally

```bash
cd mobile
npm install
npx expo start
```

Scan the QR code with **Expo Go** on Android or the Camera app on iOS.

## 4. Typecheck & Native Builds (EAS)

Verify TypeScript:

```bash
cd mobile
npm run typecheck
```

Build an installable Android `.apk` preview:

```bash
cd mobile
npx eas build -p android --profile preview
```

Build production store binaries:

```bash
npm run build:aab
npm run build:ios
```
