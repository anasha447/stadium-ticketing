# Sprint 2 — Seat Map & Atomic Holds

| | |
|---|---|
| **Sprint goal** | A Match's stadium (120 Blocks, 60,560 Seats) is in Postgres and Redis and readable over HTTP, and up to 4 Seats are held atomically: a race of 500 threads yields exactly one winner. |
| **Dates** | Nov 25 – Dec 8, 2026 |
| **Capacity** | 24 points · **Milestone** M0 Foundation · **Decision point** the Sprint Review checks the pace (ROADMAP) |
| **Status** | Detailed. Re-planned 2026-11-25: TKT-104 to 106 carried over from Sprint 1; TKT-203 to 205 moved to Sprint 3 |

| Rank | Ticket | Issue | Title | Pts | Depends on |
|---|---|---|---|---|---|
| 1 | TKT-104 | [#48](https://github.com/anasha447/stadium-ticketing/issues/48) | Seat Map Generator — 120 Blocks, 60,560 Seats, idempotent | 5 | TKT-103 |
| 2 | TKT-105 | — | Seat Map REST API | 3 | TKT-104 |
| 3 | TKT-106 | — | Redis Seat States + Warmup + Occupancy | 5 | TKT-104 |
| 4 | TKT-201 | — | Seat State rules + Hold (pure domain) | 3 | TKT-106 |
| 5 | TKT-202 | — | Atomic hold in Redis (Lua) + race tests | 8 | TKT-201 |

**Sprint demo**
```bash
docker compose up -d
./mvnw -pl services/inventory spring-boot:run
curl -X POST localhost:8081/admin/matches/1/seatmap               # 201
curl -X POST localhost:8081/admin/matches/1/seatmap               # 409
curl localhost:8081/matches/1/seatmap | jq '.blocks | length'     # 120
curl localhost:8081/matches/1/seatmap | jq '.seatCount'           # 60560
curl -X POST localhost:8081/admin/matches/1/warmup                # 204
curl localhost:8081/matches/1/occupancy | jq '{available,held,sold}'  # {"available":60560,"held":0,"sold":0}
./mvnw -pl services/inventory verify -Dit.test=HoldRaceIT         # the race test
```
Plus: the merged PRs on GitHub with green CI checks.

---

## TKT-104 — Seat Map Generator — 120 Blocks, 60,560 Seats, idempotent

**Goal** — When an Admin generates the Seat Map of a Match, the frontend's stadium is
stored: 120 Blocks on three Levels with their Tiers and seats per Row. Generating it
again changes nothing.

**Why** — This is the substrate the atomic arbiter needs in Sprint 2. The layout rules
are pure logic, testable in milliseconds; storing them is a separate step. The frontend
draws the bowl from `rowSeats`, so the backend must produce exactly the mock's stadium
(`frontend/stadium-site/lib/api/mock/seat-map.ts`).

**Acceptance criteria**
- Generating a Seat Map gives 120 Blocks, 40 per Level, numbered 101–140, 201–240,
  301–340, and 60,560 Seats in total (DATA-MODEL §2, *The stadium*).
- Each Level's Rows grow evenly from front to back: Lower 24 Rows of 18 → 24, Club 12 of
  22 → 25, Upper 28 of 22 → 30.
- Blocks go round the bowl 12 / 8 / 12 / 8 (west, north, east, south), and Tiers follow
  the table in DATA-MODEL §2: e.g. 206 is `CLUB_PREMIUM`, 101 is `VIP_2`, 117 is
  `STANDARD`, 301 is `VIP_2`.
- `SeatMap.contains(seatId)` is true for `214-R07-12` and false for `214-R13-01` (Club
  has 12 Rows), `101-R01-19` (front Row has 18), `999-R01-01` and badly formed ids.
- `SeatMap.offsetOf(seatId)` gives the Seat's place in its Block, Rows front to back:
  `101-R01-01` → 0, `101-R02-01` → 18.
- Each Block carries the default Base Price of its Tier from configuration
  (`stadium.tiers.<tier>.base-price`).
- The same layout always produces the same Seat Map.
- Given a Seat Map already exists for a Match, when it is generated again, then nothing
  is inserted and the result says it already exists.
- The 120 Blocks are inserted as one batch; the observed statement count is noted in the PR.
- The layout logic has no Spring or I/O imports.

**Out of scope** — HTTP (TKT-105), Redis (TKT-106), Price Overrides (TKT-703), triggering
from `catalog` (TKT-404).

**Learning focus** — pure domain vs application service · porting rules from another
codebase with the same examples as tests · `@ConfigurationProperties` and binding a map
of `BigDecimal` · `@Transactional` and its proxy · `JdbcTemplate.batchUpdate` vs
`saveAll` · `ON CONFLICT DO NOTHING` as database-level idempotency.

**Points** 5 · **Depends on** TKT-103

---

## TKT-105 — Seat Map REST API

**Goal** — A Fan can fetch the Seat Map of a Match to draw the stadium; an Admin can
trigger its generation over HTTP.

**Why** — The first public contract of `inventory`; it also sets the error format
(`ProblemDetail`) every later endpoint follows. The shape is the frontend's (D-5):
120 Blocks with `rowSeats`, not one object per Seat.

**Acceptance criteria**
- `POST /admin/matches/{matchId}/seatmap` → 201 with a `Location` header; a second call → 409
  as `application/problem+json`.
- `GET /matches/{matchId}/seatmap` → 200 with `matchId`, `currency` (`EUR`),
  `seatCount` (60560) and 120 `blocks`, each with `id`, `level`, `position`, `side`,
  `tier`, `basePrice` (a string like `"180.00"`) and `rowSeats` (ARCHITECTURE §11).
- `GET` for a Match with no Seat Map → 404 `/problems/not-found`.
- A non-numeric `matchId` → 400 as `application/problem+json`.
- No JPA entity type appears in the web layer.

**Out of scope** — Seat **state** (TKT-106 and Sprint 2); authentication (TKT-604) — note
the open Admin endpoint in the PR.

**Notes** — Every Admin path starts with `/admin`, so one gateway rule can guard them all
(TKT-604). The `GET` stays public.

**Learning focus** — what the `DispatcherServlet` does with a return value · DTOs vs
entities · `@RestControllerAdvice` + `ProblemDetail` · `@WebMvcTest` vs `@SpringBootTest` ·
`@MockitoBean` (Boot 4) · Jackson 3 and writing `BigDecimal` as a string.

**Points** 3 · **Depends on** TKT-104

---

## TKT-106 — Redis Seat States + Warmup + Occupancy

**Goal** — The live Seat States of a Match live in Redis, one string per Block, can be
rebuilt from Postgres at any time without exposing a half-built map, and Occupancy is
readable over HTTP for the Match and for each Block.

**Why** — Redis is the fast arbiter Sprint 2 builds on; Postgres is the truth for sales.
Warmup is how Redis recovers from loss, so it must be repeatable and atomic to readers.
Seat States are stored in the shape the API returns (ADR-0008), so reading the whole
stadium is a copy, not a build.

**Acceptance criteria**
- Given `docker compose up -d`, then `redis-inventory` (pinned version, AOF every second)
  reports `healthy`, and `/actuator/health` shows a `redis` component `UP`.
- Given a fresh Seat Map, when Warmup runs, then each of the 120 Blocks has a string of
  `A`s as long as its Seats (504 for Block 101), and Occupancy is
  `{available 60560, held 0, sold 0}`, with each Block's counters matching its string.
- Given 3 SOLD Seat Claims, when Warmup runs, then exactly those characters are `S`, and
  Occupancy is `{60557, 0, 3}` with the right Block counters.
- Given Redis was flushed, when Warmup runs, then the state is identical to before;
  running Warmup twice gives the same state.
- A reader never observes a partially built map: all 121 staging keys are renamed in one
  `MULTI`/`EXEC`.
- Every key name contains the Match hash tag `match:{<matchId>}:`.
- `POST /admin/matches/{matchId}/warmup` → 204, or 404 when there is no Seat Map;
  `GET /matches/{matchId}/occupancy` → the counters, with `blocks` per Block.

**Out of scope** — Holds and Lua (Sprint 2); `GET seat-states` (TKT-203); Warmup on
application start.

**Learning focus** — what Spring Data Redis auto-configures (Lettuce) · `StringRedisTemplate`
vs `RedisTemplate` and the serializer trap · string vs hash vs bitmap for one Block ·
pipelining vs `MULTI` vs Lua · why `MULTI` is atomic here only because every key shares
one hash slot · reading Seat Claims in batches · why Warmup on boot is wrong with
several pods.

**Points** 5 · **Depends on** TKT-104

---

## TKT-201 — Seat State rules + Hold (pure domain)

**Goal** — The rules of Seat State and Hold are expressed in pure code, so every adapter
enforces the same rules and they are tested in milliseconds.

**Why** — "The domain states the rules; Lua enforces them atomically." These tests become
the checklist the Lua script in TKT-202 must satisfy.

**Acceptance criteria**
- Allowed transitions: available → held, held → available, held → sold, sold → available.
  Every other transition is rejected — all 9 pairs are checked.
- A Hold has 1–4 distinct Seats and expires after it was made; anything else cannot be created.
- The outcome of a hold attempt is exactly one of: *acquired* (the Hold), *conflict*
  (which Seats), *cap exceeded* (how many Seats the Fan already holds) — and callers are
  forced by the compiler to handle all three.
- No Spring or JPA import in `domain/`.

**Out of scope** — Redis, Spring, HTTP.

**Learning focus** — why the domain carries no framework annotations · result types vs
exceptions · the transition table as a spec for code in another process (Lua).

**Points** 3 · **Depends on** TKT-106

---

## TKT-202 — Atomic hold in Redis (Lua) + race tests

**Goal** — When a Fan holds up to 4 Seats, they get all of them or none, even while
thousands of others try at the same moment.

**Why** — The heart of the platform (ADR-0001): one Lua script checks and changes every
Seat inside Redis's single command thread, so no interleaving is possible.

**Acceptance criteria**
- Given 4 free Seats, when they are held, then all 4 belong to the new Hold, their
  characters in the Block strings are `H`, and Occupancy is `{60556, 4, 0}` with the
  Block's counters moved too.
- Given the 4th requested Seat is already held, then the result is a conflict naming it
  and **no** Seat changes.
- Given 500 concurrent requests for the same 4 Seats, then exactly one is acquired and 499
  are conflicts, and every Seat names the winner's Hold — repeated 100 times.
- Given a Fan with a live 3-seat Hold, when they ask for 2 more, then the cap is exceeded
  with current count 3.
- A Seat whose Hold has expired but was not yet cleaned up can be held (lazy expiry
  through `ZSCORE` on `holds:expiring`, DATA-MODEL §1).
- An unknown Seat id never reaches the script: `SeatMap.contains` rejects it first, and
  Java passes each Seat's offset.
- The script never builds key names; every key carries the Match hash tag.

**Notes** — Called directly from an adapter class: no port (ADR-0005). Time comes from
the caller (testable), and the script stays under ~60 lines; anything bigger belongs in Java.

**Out of scope** — release (TKT-203), HTTP (TKT-204), adjacent-seat search (Sprint 3).

**Learning focus** — why Redis runs commands on one thread · Lua atomicity and its limits ·
`EVAL` vs `EVALSHA` · hash slots and `CROSSSLOT` · why `synchronized` can't protect a race
across JVMs · a concurrency test harness (start gate) · Testcontainers singleton containers.

**Points** 8 · **Depends on** TKT-201

---

## Daily log

| Date | Done | Next | Blocked |
|---|---|---|---|
| | | | |

## Sprint Review

## Retrospective

| Keep | Change | Try |
|---|---|---|
| | | |
