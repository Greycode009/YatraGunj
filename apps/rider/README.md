# AutoRide Rider app (React Native + Expo)

Same setup as the driver app — see `apps/driver/README.md` for the web-React → React
Native cheat sheet. Shared UI (buttons, map, login screens) lives in `packages/mobile-ui`.

```
src/
  app/
    _layout.tsx           root: translations, React Query, login, live connection
    login.tsx, verify.tsx phone + SMS code (shared screens)
    (rider)/
      home.tsx            book: pickup pin -> destination pin -> your price -> "Find auto"
      ride/[id].tsx       one ride: live offers -> driver coming (live map, trip code) -> pay cash
      settings.tsx
  components/ride-parts.tsx   offer card, driver card (big number plate), trip code, end screen
  lib/                        api, auth, realtime (Socket.IO), queries, i18n
```

## How a booking flows

1. `home.tsx` — the rider drags the map (centre pin) and types a landmark → `POST /rides/estimate`
2. "Find auto" → `POST /rides` with an `Idempotency-Key` (retry-safe)
3. `ride/[id].tsx` — offers arrive live (`ride:bid` socket event) → "Accept" → `POST /rides/:id/offers/accept`
4. The auto's position arrives live (`ride:driver-location`); status changes arrive as `ride:updated`
5. The rider tells the driver the 4-digit **trip code**; the driver starts and ends the trip

## Run

```bash
pnpm --filter @autoride/rider dev       # scan the QR code with Expo Go
```

Put your PC's Wi-Fi IP in `apps/rider/.env` (`EXPO_PUBLIC_API_URL=http://192.168.x.x:3000`).
