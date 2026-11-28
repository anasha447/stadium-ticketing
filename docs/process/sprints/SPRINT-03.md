# Sprint 3 — Expiry, Price & Events

| | |
|---|---|
| **Sprint goal** | A Fan can hold Seats over HTTP and release them; abandoned Holds free themselves; every Hold comes with an immutable, correctly priced Quote; hold lifecycle events reach Kafka. |
| **Dates** | Dec 9 – Dec 22, 2026 |
| **Capacity** | 24 points (22 planned) · **Milestone** M1 Bookable Core |
| **Status** | Re-planned 2026-11-25: TKT-203 to 205 came from Sprint 2; TKT-301 and 302 moved to Sprint 4. Refine with `/grill-with-docs` at Sprint 3 Planning |

| Rank | Ticket | Issue | Title | Pts | Depends on |
|---|---|---|---|---|---|
| 1 | TKT-203 | — | Release + lazy expiry | 3 | TKT-202 |
| 2 | TKT-204 | — | Hold API: create, get, release, 4-seat cap | 5 | TKT-202, TKT-203 |
| 3 | TKT-205 | — | Hold expiry sweeper (safe with several pods) | 3 | TKT-203 |
| 4 | TKT-303 | — | Pure pricing module | 5 | — |
| 5 | TKT-304 | — | Immutable Quote with every Hold | 3 | TKT-303, TKT-204 |
| 6 | TKT-305 | — | Kafka + `contracts` + hold lifecycle events | 3 | TKT-205 |

**Sprint demo**
```bash
curl -X POST localhost:8081/matches/1/holds -H 'X-Fan-Id: 1' -H 'Content-Type: application/json' \
     -d '{"mode":"EXPLICIT","seatIds":["214-R07-01","214-R07-02"]}'          # 201, with its Quote
# same seats, other Fan → 409 with conflictingSeatIds
# DELETE /matches/1/holds/{id} → 204; occupancy back to 60560/0/0
curl 'localhost:8081/matches/1/seat-states?blocks=214' | jq -r '.blocks["214"][0:30]'
```

---

## TKT-203 — Release + lazy expiry

**Goal** — A Fan can release a Hold, and Seats of an abandoned Hold are available the
moment it expires — even if no background job has run.

**Why** — Expiry is the clock of record: correctness must not wait for a sweeper.

**Acceptance criteria**
- Releasing a Hold frees exactly its own Seats; a Seat meanwhile held by someone else is untouched.
- Releasing the same Hold twice: the second call changes nothing, counters unchanged.
- Given a Hold that lives 1 s and no sweeper, when it expires, then its Seats show as
  available and can be held again.
- `GET /matches/{matchId}/seat-states` returns one `A`/`H`/`S` string per Block, read
  with one `MGET`; `?blocks=101,102` returns only those Blocks. The read does not apply
  lazy expiry: an expired Seat shows `H` until the sweeper frees it (ADR-0008).

**Out of scope** — the sweeper (TKT-205), the hold endpoints (TKT-204).

**Learning focus** — idempotency as a design property · compare-and-set · why keyspace
notifications are not reliable · waiting in tests with Awaitility.

**Points** 3 · **Depends on** TKT-202

---

## TKT-204 — Hold API: create, get, release, 4-seat cap

**Goal** — A Fan can hold Seats picked on the map, see how long the Hold has left, and release it.

**Acceptance criteria**
- `POST /matches/{m}/holds` with explicit Seats → 201 with `holdId`, `seatIds`, `expiresAt`.
- Seats taken → 409 `/problems/seats-unavailable` with `conflictingSeatIds`.
- More than 4 Seats, duplicates or unknown Seat ids → 422 `/problems/invalid-hold`; cap
  exceeded → 422 `/problems/purchase-limit` with `currentSeats`.
- `GET` of one's own Hold → the Hold with `expiresAt`; of an expired Hold → 404
  `/problems/hold-expired`.
- The cap counts live Holds only. Bought Tickets count towards four only once the
  Purchase Limit ledger exists (TKT-1003); until then the frontend stops it.
- `DELETE` by another Fan → 404 (do not reveal the Hold exists); by the owner → 204 and
  the Seats are available.
- The Fan comes from a temporary `X-Fan-Id` header (replaced by JWT in TKT-604); the Hold
  lifetime is configurable (default 8 minutes).

**Out of scope** — adjacent mode (TKT-302), Quote (TKT-304).

**Learning focus** — Bean Validation and where it runs · `@RequestHeader` · mapping result
types to HTTP status · `Duration` binding · 404 vs 403 as an information leak.

**Points** 5 · **Depends on** TKT-202, TKT-203

---

## TKT-205 — Hold expiry sweeper (safe with several pods)

**Goal** — Seats from expired Holds turn available on everyone's map within about a
second, and Occupancy counters are right.

**Why** — Lazy expiry gives correctness; the sweeper gives UX and accurate counters. Several
pods may sweep at once: `release_hold` is atomic and idempotent, so one wins and the others
change nothing. No lock is needed (ShedLock was dropped on 2026-11-25).

**Acceptance criteria**
- An expired Hold is released within 2 s and Occupancy returns to its pre-hold value.
- A Hold the Fan released before expiry is not counted twice.
- With two application instances, each expired Hold is released exactly once,
  and only the winner publishes.
- A failure on one Match does not stop the sweep of other Matches.
- Metrics: a counter of expired Holds and a timer per sweep.

**Notes** — Hold events go through a publisher with a no-op adapter until TKT-305 (two
adapters → a real port, ADR-0005).

**Out of scope** — publishing to Kafka (TKT-305).

**Learning focus** — `@Scheduled` (`fixedDelay` vs `fixedRate`) and the scheduler thread ·
idempotency instead of a distributed lock · Micrometer counters and timers · bounded
batches per tick.

**Points** 3 · **Depends on** TKT-203

---

## TKT-303 — Pure pricing module

**Goal** — Seat prices follow published rules — Tier, Importance, demand, Time Decay,
Group Discount — and never go below the Price Floor.

**Acceptance criteria**
- A table of at least 30 cases (Tier × Importance × demand × hours to kickoff) passes.
- Demand above 1.5× is capped at 1.5×.
- A surge never cancels Time Decay.
- The Price Floor wins when decay would go below it.
- Group Discount ladder: Seat 1 = 0 %, 2 = 5 %, 3 = 10 %, 4 = 15 %; 5 Seats rejected.
  It applies only when every Seat sits together in one Row; otherwise every line is 0 %.
- Base Price comes from the Match's Price Override for the Tier if there is one,
  otherwise the default per Tier (Club Premium, VIP 1, VIP 2, Standard) from configuration.
- Property: the price never rises as kickoff gets closer (demand fixed).
- Money is calculated with `BigDecimal`, rounded HALF_EVEN once per line.

**Notes** — Importance and demand come through a signals port with a constant adapter
until Sprint 9 (two adapters over time → a real port, ADR-0005).

**Learning focus** — table-driven tests from CSV · keeping a pricing engine pure · the
`BigDecimal.equals` scale trap · how Jackson 3 writes `BigDecimal`.

**Points** 5 · **Depends on** —

---

## TKT-304 — Immutable Quote with every Hold

**Goal** — The price a Fan sees when holding Seats is exactly the price they pay (ADR-0002).

**Acceptance criteria**
- Every hold response contains a Quote whose total equals the sum of its lines.
- Changing price rules after a Quote was issued does not change that Quote.
- A Quote expires with its Hold (404 afterwards); `GET /matches/{m}/quotes/{q}` returns it before.
- If the Hold succeeds but storing the Quote fails, the Hold is released and the request
  fails — no Hold without a price.

**Learning focus** — an immutable value with a lifetime tied to another key · compensating
an earlier step when a later one fails (the saga idea, in miniature).

**Points** 3 · **Depends on** TKT-303, TKT-204

---

## TKT-305 — Kafka + `contracts` + hold lifecycle events

**Goal** — Other services learn when Seats are held, released or expire.

**Acceptance criteria**
- Kafka (KRaft, pinned version, healthcheck) runs in Compose.
- A `contracts` module with no Spring dependency holds the event records, each with a
  schema version, event id, time and Match id; each round-trips through JSON.
- A Hold → one `seat.held` event keyed by Match id; an expiry → exactly one `hold.expired`.
- `seat.held` and `seat.released` carry the Seat ids in the `214-R07-12` form; the
  gateway turns them into the browser's `seat-delta` later (TKT-801).
- With Kafka down, Holds still succeed and a failure counter increases (best-effort).

**Learning focus** — partitions, keys and ordering · producer idempotence and `acks` ·
at-most-once vs at-least-once · why these events skip the Outbox.

**Points** 3 · **Depends on** TKT-205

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
