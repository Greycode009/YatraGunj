# AutoRide Admin panel (React + Vite + Tailwind)

Plain React — the same React you know from the web.

```
src/
  main.tsx              routes (React Router) + providers (React Query, login state)
  index.css             Tailwind + brand colour (bg-brand, text-brand)
  lib/
    api.ts              shared API client (@autoride/api-client), tokens in localStorage
    auth.tsx            admin login state (React Context)
    i18n.ts             English / Nepali (texts in packages/i18n under "adminApp")
    format.ts           error messages + date formatting
  components/
    Layout.tsx          sidebar (desktop) / top menu (phone)
    ui.tsx              Button, Card, Badge, ReasonDialog…
  pages/
    LoginPage.tsx       phone + OTP, admins only
    DashboardPage.tsx   numbers + drivers by status
    DriversPage.tsx     list, status tabs, phone search (filters live in the URL)
    DriverDetailPage.tsx documents (approve/reject), approve/reject/suspend/reinstate
    LiveMapPage.tsx     online autos on OpenStreetMap (MapLibre), refreshes every 5s
```

**Server data** is loaded with TanStack Query (`useQuery` / `useMutation`) — it caches,
retries and refreshes for you, so there's no manual `useEffect` + `fetch`.

**Shared packages** (`@autoride/types`, `i18n`, `api-client`) are used straight from
their TypeScript source (see `vite.config.ts`), so editing them hot-reloads here.

## Run

```bash
pnpm --filter @autoride/api dev      # API on :3000
pnpm --filter @autoride/admin dev    # admin on http://localhost:5173
```

Log in with the seeded admin: `9800000000`, code `123456` (dev).

## Notes

- The map uses free OpenStreetMap tiles — fine for an admin panel. For heavy use,
  switch the tile URL in `LiveMapPage.tsx` to a hosted provider (MapTiler, Stadia…).
- Tokens are stored in `localStorage`. Before going public we'll move the refresh
  token to an httpOnly cookie (phase 11 security review).
