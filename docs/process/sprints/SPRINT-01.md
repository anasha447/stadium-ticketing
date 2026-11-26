# Sprint 1 — Walking Skeleton of the Seat Map

| | |
|---|---|
| **Sprint goal** | A Match has the frontend's stadium (120 Blocks, 60,560 Seats) in Postgres and its Seat States in Redis, both readable over HTTP — with CI checking every PR. |
| **Dates** | Wed Nov 11 – Tue Nov 24, 2026 |
| **Capacity** | 23 points · **Milestone** M0 Foundation |
| **Re-planned** | 2026-11-16 (issue #39): the stadium, the schema and the Redis layout follow the frontend (ADR-0007, ADR-0008). Unfinished tickets carry over to Sprint 2 at the Review. |

| Rank | Ticket | Issue | Title | Pts | Depends on |
|---|---|---|---|---|---|
| 0 | TKT-100 | — | Repository baseline ✅ | 0 | — |
| 1 | TKT-101 | — | Walking skeleton: root POM + `inventory` (Web, Actuator) ✅ | 3 | TKT-100 |
| 2 | TKT-102 | [#43](https://github.com/anasha447/stadium-ticketing/issues/43) | CI on every pull request ✅ | 2 | TKT-101 |
| 3 | TKT-103 | [#46](https://github.com/anasha447/stadium-ticketing/issues/46) | Postgres + Seat Map schema + overselling backstop ✅ | 5 | TKT-102 |
| 4 | TKT-104 | [#48](https://github.com/anasha447/stadium-ticketing/issues/48) | Seat Map Generator — 120 Blocks, 60,560 Seats, idempotent → Sprint 2 | 5 | TKT-103 |
| 5 | TKT-105 | — | Seat Map REST API → Sprint 2 | 3 | TKT-104 |
| 6 | TKT-106 | — | Redis Seat States + Warmup + Occupancy → Sprint 2 | 5 | TKT-104 |

The ticket bodies below are the source for the GitHub Issues. Once an issue exists, its
number goes in the **Issue** column and the issue becomes the place to edit the ticket.

The demo moves to Sprint 2 with the three tickets it needs.

---

## TKT-100 — Repository baseline ✅

Done 2026-11-10: first commit on `main`, root `.gitignore` and `.gitattributes` (LF),
planning docs pushed.

---

## TKT-101 — Walking skeleton: root POM + `inventory` (Web, Actuator)

**Goal** — A buildable multi-module Maven project containing the `inventory` service,
which starts and reports itself healthy. Every later ticket gets a home.

**Why** — A *walking skeleton* is the thinnest slice that runs end to end (build → start
→ answer a request) before any feature exists. The root POM holds the Spring Boot version
once, so five services can never drift apart.

**Acceptance criteria**
- Given a fresh clone, when `./mvnw clean verify` runs **from the root**, then the build
  succeeds and runs `inventory`'s tests.
- Given `inventory` is running locally, when a client calls `GET /actuator/health` on port
  8081, then it answers 200 with status `UP`.
- `inventory` inherits the Spring Boot version from the root POM; no Boot-managed
  dependency declares its own version.
- There is one Maven Wrapper, at the root.
- The **Commands** section of `CLAUDE.md` is filled in.

**Out of scope** — databases, Redis and Docker Compose (they arrive with TKT-103 and
TKT-106), CI (TKT-102).

**Learning focus** — aggregator vs parent POM · starters and `dependencyManagement` ·
what `@SpringBootApplication` really is · how auto-configuration decides · Actuator.

**Points** 3 · **Depends on** TKT-100

---

## TKT-102 — CI on every pull request ✅

Done 2026-11-18 in PR [#44](https://github.com/anasha447/stadium-ticketing/pull/44): `.github/workflows/ci.yml` runs `./mvnw -B verify` on Java 21 for every PR and push to `main`; red seen once on purpose; Maven cache restored on later runs; repo made public and `main` protected by a ruleset requiring the `build` check.

**Goal** — Every pull request and every push to `main` runs the full build and test suite
on GitHub, and `main` cannot receive a red change.

**Why** — CI is the reviewer that never gets tired: "works on my machine" never reaches
`main`. It is a pipeline check, not part of the TDD loop.

**Acceptance criteria**
- Given a pull request, when it is opened or updated, then a check runs `./mvnw -B verify`
  on Java 21 (Temurin) and reports its result on the PR.
- Given a pull request with a failing test, then the check is red — observed once on this
  ticket's own PR — and green again after the fix.
- Maven dependencies are cached between runs.
- `main` requires the check to pass before merging (branch protection; needs a public repo
  on a free account — decide and note it in the PR).

**Out of scope** — deployment; the nightly 1000× race run (Icebox).

**Learning focus** — workflow → job → steps · `pull_request` vs `push` triggers · caching ·
status checks and branch protection · why Testcontainers needs Docker on the runner.

**Points** 2 · **Depends on** TKT-101

---

## TKT-103 — Postgres + Seat Map schema + overselling backstop ✅

Done 2026-11-23 in PR [#47](https://github.com/anasha447/stadium-ticketing/pull/47): Postgres 18 in Compose, Flyway V1 (layout tables + `uniq_sold_seat`), JPA validated against it, 23 tests on Testcontainers.

**Goal** — Seat Maps, Blocks and Seat Claims are stored in Postgres, and the database
itself makes selling the same Seat twice impossible.

**Why** — Redis is the fast arbiter, but correctness must not depend on it (ADR-0001).
The partial unique index is the last line of defence. Postgres stores the layout, not
the Seats (ADR-0007): 120 Blocks per Match with their seats per Row, and one Seat Claim
per real sale. The whole inventory schema is designed in DATA-MODEL §2; this ticket
creates the three tables it tests.

**Acceptance criteria**
- Given `docker compose up -d`, then a Postgres container (pinned version) reports
  `healthy` and the inventory database exists.
- Given a clean database, when `inventory` starts, then Flyway applies `seat_maps`,
  `blocks` and `seat_claims` from DATA-MODEL §2 as version 1. There is no `seats` table.
- A Block's `level`, `side` and `tier` accept only the listed values; `row_seats` must
  have at least one Row and no Row of zero Seats.
- Given a Seat already has a SOLD Seat Claim, when a second SOLD claim for the same Seat
  of the same Match is saved, then the database rejects it.
- Given a CANCELLED claim for a Seat, when a SOLD claim for that Seat is saved, then it
  is accepted.
- SOLD claims for different Seats of the same Match are all accepted.
- A Seat Claim whose Seat id names another Block (`215-R07-12` on Block `214`), or a
  Block that does not exist, is rejected.
- The JPA mapping matches the schema exactly (startup with schema validation passes),
  including `row_seats` as an array.
- `/actuator/health` shows a `db` component `UP`; with Postgres stopped, `inventory` fails
  to start (observed once, noted in the learning notes).

**Out of scope** — generating the layout, HTTP endpoints, Redis, `match_tier_prices`
(TKT-703).

**Lesson story** — tell it as the problem Anas solved: "I first kept 5,000 Seats so the
site would be fast on my machine. The frontend needed 60,000. Creating a Seat when a Fan
books it would write Postgres on the hold path and race. So I stored the layout instead:
120 rows, and Postgres sees only the real sales." Measure it: rows and table size for
one Match, both ways.

**Learning focus** — Flyway in Boot 4 (the starter matters) · entities and the
persistence context · `@EmbeddedId` · `EnumType.STRING` · mapping a Postgres `INT[]` in
Hibernate 7 (check RESOURCES, not memory) · partial unique indexes and CHECK with a
regex · why the violation appears at flush · `@DataJpaTest` + Testcontainers +
`@ServiceConnection` · Compose healthchecks.

**Points** 5 · **Depends on** TKT-102

---

## Carried over

TKT-104, TKT-105 and TKT-106 moved to Sprint 2 on 2026-11-25. Their tickets are now in
[`SPRINT-02.md`](SPRINT-02.md).

---

## Daily log

| Date | Done | Next | Blocked |
|---|---|---|---|
| | | | |

## Sprint Review

Accepted: TKT-101, 102 and 103, **10 of 23 points**. Returned: TKT-104 (started), 105 and 106.

_Still to write: the demo result and the sprint's interview question._

## Retrospective

| Keep | Change | Try |
|---|---|---|
| | | |
