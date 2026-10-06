# AutoRide Driver app (React Native + Expo)

If you know React, you already know most of this. Differences from React on the web:

| Web React | React Native |
|---|---|
| `<div>` | `<View>` |
| `<p>`, `<span>` | `<Text>` (ALL text must be inside `<Text>`) |
| `<button onClick>` | `<Pressable onPress>` (see `BigButton` in `src/components/ui.tsx`) |
| `<input>` | `<TextInput>` (see `TextField`) |
| CSS files / className | `style={{ ... }}` objects, `StyleSheet.create` |
| React Router | **Expo Router**: every file in `src/app/` is a screen |
| localStorage | `expo-secure-store` (encrypted) |

Hooks, state, context, props, `useEffect` — all exactly the same.

## Folder map

```
src/
  app/                    SCREENS (file path = route)
    _layout.tsx           root: translations, React Query, login state, navigation stack
    index.tsx             redirects to /login or /home
    login.tsx, verify.tsx phone + SMS code
    (driver)/             needs login ("(driver)" is a group — not part of the URL)
      _layout.tsx         login guard + header
      home.tsx            registration progress OR the big ONLINE/OFFLINE button
      register/details.tsx, vehicle.tsx, documents.tsx
      settings.tsx        language + logout
  components/             ui.tsx (Button, TextField, Card…), online-panel, registration-view
  lib/
    api.ts                the API client (shared package @autoride/api-client)
    auth.tsx              login state (React Context)
    location.ts           GPS tracking (background + foreground modes)
    upload.ts             take photo -> shrink -> upload document
    i18n.ts               Nepali/English (texts live in packages/i18n)
    queries.ts            server data hooks (TanStack Query)
    theme.ts              colours and sizes
```

## Run it on your phone (Expo Go)

1. Install **Expo Go** from the Play Store. Phone and PC on the **same Wi-Fi**.
2. Put your PC's Wi-Fi IP in `apps/driver/.env` (`ipconfig` → IPv4 Address):
   `EXPO_PUBLIC_API_URL=http://192.168.x.x:3000`
3. Same IP in `apps/api/.env`: `S3_PUBLIC_ENDPOINT=http://192.168.x.x:9000`
4. Start the API (`pnpm --filter @autoride/api dev`) and the app (`pnpm --filter @autoride/driver dev`)
5. Scan the QR code with Expo Go. Edit code → save → the phone updates instantly.

**Expo Go limitation:** on Android it can't run background tasks, so GPS is only sent
while the app is open (you'll see a yellow "Test mode" note). Everything else works.

## Background GPS (development build)

To test GPS with the screen off you need a development build — your own app with
the native background-location code inside. Build it once in the cloud with EAS:

```bash
npx eas-cli@latest login
npx eas-cli@latest build --profile development --platform android
```

Install the APK it gives you, then run `pnpm --filter @autoride/driver dev` and open
the project from that app instead of Expo Go. (We set this up properly in phase 11.)
