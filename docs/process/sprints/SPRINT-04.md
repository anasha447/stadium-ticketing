# Sprint 4 — Seats Together & Catalog Core

| | |
|---|---|
| **Sprint goal** | A Fan can ask for "4 seats together" and get the best Run without leaving Orphans; Matches exist in `catalog` and announce themselves. |
| **Dates** | Dec 23, 2026 – Jan 5, 2027 |
| **Capacity** | 24 points |
| **Status** | TKT-301 and 302 at outline level (moved from Sprint 3 on 2026-11-25); TKT-401 to 403 are titles only. Detail them one sprint ahead |

| Rank | Ticket | Issue | Title | Pts | Depends on |
|---|---|---|---|---|---|
| 1 | TKT-301 | — | Run search + No-Orphan scorer (pure, property-tested) | 5 | TKT-201 |
| 2 | TKT-302 | — | Seats together: ranked candidates held atomically | 8 | TKT-301, TKT-204 |
| 3 | TKT-401 | — | `catalog` service: Competition, Team, Match + Flyway | 3 | — |
| 4 | TKT-402 | — | `MatchFeed` port + fixture adapter (offline, no API key) | 3 | TKT-401 |
| 5 | TKT-403 | — | Match creation + `match.scheduled` via Outbox | 5 | TKT-402, TKT-305 |

---

## TKT-301 — Run search + No-Orphan scorer (pure, property-tested)

**Goal** — For a Fan asking for k Seats together, the system ranks the best available Runs
and avoids leaving single unsellable Seats.

**Why** — Rich policy lives in pure Java where it can be property-tested; Lua only verifies
and holds (DESIGN §A).

**Acceptance criteria**
- Example: in a Row `[x . . . . x]`, k = 2 → the best Run leaves no single free Seat.
- In a Row `[x . . x]`, k = 1 → an Orphan is unavoidable, and a candidate is still
  returned, marked as allowed to leave one (soft constraint).
- For random Rows of 1–40 Seats, random fill and k of 1–4: every candidate is contiguous,
  of length k, inside one Row, on free Seats only; if any orphan-free placement exists,
  the first candidate is orphan-free.
- The input is a Row's slice of its Block's state string (`A` free, `H`/`S` taken), cut
  out with the offsets from `row_seats` (ADR-0008).
- No Spring or Redis in this code.

**Learning focus** — property-based testing with jqwik (generators, shrinking) · soft vs
hard constraints · Yield · why scoring stays out of Redis.

**Points** 5 · **Depends on** TKT-201

---

## TKT-302 — Seats together: ranked candidates held atomically

**Goal** — "Pick 4 seats together for me" returns adjacent Seats in one request, even while
hundreds of others pick at the same time.

**Acceptance criteria**
- The result is k contiguous Seats in one Row, all in the new Hold.
- 200 concurrent requests on a nearly full Block: no Seat is held twice; every success is contiguous.
- A candidate taken between ranking and holding is skipped in favour of the next one.
- When no orphan-free Run is left, the request still succeeds with an allowed-Orphan candidate.
- Nothing available → 409 problem `no-run-available` after at most 3 attempts.
- The Fan cap applies exactly as for explicit Seats.
- The frontend's "pick seats together" switches to `mode=ADJACENT` after the backend is
  done; until then it suggests Seats in the browser and holds them by id.

**Learning focus** — optimistic read + atomic verify (the idea behind compare-and-set and
`@Version`) · bounded retry · `GETRANGE` on a Row's slice.

**Points** 8 · **Depends on** TKT-301, TKT-204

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
