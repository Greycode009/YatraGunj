# Load test — 2026-10-05 11:46 UTC

20 riders sending GPS every 2 s, 30 passengers booking and cancelling rides, admin dashboard every 5 s, for 60 s.
One API process on a developer PC → Supabase (ap-south-1) + local Redis. Routing: offline distance calculator.

| endpoint | requests | req/s | p50 ms | p95 ms | p99 ms |
|---|---:|---:|---:|---:|---:|
| admin.overview | 11 | 0.2 | 752 | 1014 | 1014 |
| passenger.book | 123 | 1.7 | 4917 | 6160 | 6357 |
| passenger.cancel | 123 | 1.7 | 3839 | 5006 | 5206 |
| passenger.estimate | 123 | 1.7 | 427 | 693 | 792 |
| passenger.offers | 123 | 1.7 | 1168 | 1769 | 1831 |
| passenger.ride | 123 | 1.7 | 1745 | 2573 | 2648 |
| rider.gps | 464 | 6.5 | 9 | 39 | 52 |
| rider.requests | 89 | 1.3 | 3350 | 7954 | 10486 |
| **all** | **1179** | **16.6** | | | |

Rides booked: 123. Errors: 0.
