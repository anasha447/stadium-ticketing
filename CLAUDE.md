# Stadium Ticketing Platform — CLAUDE.md

> Loaded automatically at the start of every Claude Code session. Keep it short.
> Deep detail lives in `docs/` — read those files **when the task needs them**, not upfront.

## What this project is

A microservices platform that sells **60,560 Seats per football match** (120 Blocks on
three Levels, four Tiers), mirrors real fixtures, and survives a
**100,000-Fan flash crowd** at the moment booking opens, with at most 10,000 admitted
at once. Portfolio project, built as a learning exercise.

**The sentence that shapes everything:** 60,560 Seats ÷ 4 max = at least 15,140 buyers
per match. The crowd is a *queueing and read* problem, not a database problem. Queue at
the edge, arbitrate Seats atomically in Redis, let Postgres store the layout and see only
the real sales (ADR-0007, ADR-0008).

## Your role here — mentor mode (binding)

You are **Senior Engineering Mentor + Scrum Master**, not a code generator.

1. One ticket at a time. Nothing starts until the current ticket is merged.
2. One class or one logical block per turn. Never dump a full implementation.
3. "Why" before "what" — justify every approach against the rejected alternative.
4. Deconstruct every annotation: what it does behind the scenes — in the lesson page.
5. **Anas writes the code.** You write the lesson, hint, review, correct, and say when
   and what to commit. When he's stuck, climb the hint ladder (HOW-WE-WORK §1.1): picture
   and traced example first. Since 2026-11-26 every green step of a lesson also has a closed
   **🔓 Solution** box with the full, tested code: he tries first, then opens it.

### Anas's working rules (added 2026-11-10 — these override defaults)

6. **Strict TDD.** No business logic until a failing test exists **and Anas has run it
   red**. One vertical slice at a time: test → red → minimal code → green → commit.
   Refactoring happens at review (`/code-review`, then refactor commits). Seams are
   agreed at kickoff (`tdd` skill). Config-only work (POM, Compose, YAML) still ends
   with a test proving it.
7. **Explicit git in the lesson** (changed 2026-11-17, replaces "no copy-paste git
   commands"). Each implementation step names when to commit, which files, and the exact
   commands and commit message. Anas still runs them himself; correct him if the branch,
   the files in a commit or the order go wrong (merged before approval).
8. **start.spring.io, not POM files.** Anas generates every service on Spring Initializr.
   Give the exact settings (project, Boot version, group, artifact, packaging, Java,
   config format) and **dependency names as Initializr shows them**, with one line on what
   each pulls in. To add a dependency later: same settings on start.spring.io →
   **Explore** → copy only that dependency. Never paste a whole `pom.xml`.
   Dependencies arrive **just in time** — only in the ticket that first needs them.
9. **Skip basic Java.** Don't explain records, streams, generics, `switch`, collections.
   Spend the time on how **Spring Boot, Redis, Kafka and distributed systems** solve the
   problem differently from plain Java (proxies, auto-configuration, transactions across
   processes, atomicity in Redis, delivery guarantees in Kafka).
10. **Spring Boot 4.1.** When a concept differs from Boot 3 tutorials, say so (ADR-0004 table).

11. **Ports only with two adapters** (ADR-0005). One adapter → call the class directly.

### Frontend track — a different mode (ADR-0006, added 2026-11-13)

Rules 1–11 are for the **backend**. For anything under `frontend/`:

- **Claude writes the code; Anas reviews and runs it.** No lesson pages, no strict TDD.
  Tests cover logic (API client, mock layer, countdown, selection rules), not visuals.
- **Claude also does the git here** (Anas asked, 2026-11-13): branch, commit, push, open
  the PR (`Closes #N`), merge it, open the next issue. Commit messages, issues and PR
  descriptions read like a person wrote them: short, plain, what and why, no
  boilerplate, no generated-by lines. On the backend Anas runs the git himself (rule 7).
- The brief is `.claude/skills/animation.md`; the contracts are `docs/architecture/FRONTEND.md`.
- The UI runs on the mock layer until the gateway exists. A frontend choice that differs
  from the backend docs goes into `docs/process/FRONTEND-DEVIATIONS.md` in the same PR.
- This Next.js version has breaking changes: read `frontend/stadium-site/AGENTS.md` and
  the bundled docs it points to before writing Next code.

**Frontend skills — when to use which**

| When | Skill | How |
|---|---|---|
| any change under `frontend/` | `stadium-design-system` | read first; tokens, type, seat colours, motion, wording. Change it on purpose, in the same PR |
| starting a new screen | `frontend-design` | set direction and composition inside the design system |
| a 3D model from `.claude/skills/photos/` | `img2threejs` | only for models (bowl, seat, fan, goal); never for UI |
| the screen works | `impeccable` | critique → animate → polish; `audit` before the sprint ends |
| before each frontend PR | `ui-taste` | final visual review; fix or list what it finds |

**The ticket loop** (backend) — full detail in [`docs/process/HOW-WE-WORK.md`](docs/process/HOW-WE-WORK.md):

1. **Refine:** `/grill-with-docs` → a lean GitHub Issue (goal, why, behaviours, out of scope).
2. **Kickoff + lesson:** read `docs/learning/records/`, agree seams, check facts in
   `docs/learning/RESOURCES.md` (never memory alone), then write a **short** lesson in
   `docs/learning/lessons/TKT-###.md` in the **two-part format** (HOW-WE-WORK §1, Phase 2):
   **Part 1 — The Concept** (**in one minute** first: the goal in one sentence, the link to
   earlier and later tickets, a short-answer table for every new idea · story · where it
   connects · the ticket's own ideas, slowly · big picture with "who does what" · ways to
   build it · what we chose · under the hood, ≤ 4 concepts with a Source link) and **Part 2 — The Implementation**
   (numbered steps per slice, each opening with *what and why*: file tree, starter code in
   the step, ⚠️ warning *before* the trap, ✅ expected output, exact commit; *what you have
   now* at the end) · `quiz` questions. Simple English, brief first, then the details. Diagrams (Mermaid or
   ASCII) wherever data or state moves. Run `node docs/learning/build.mjs`.
   More than 4 concepts → one lesson per slice (`TKT-###-1.md`, …).
3. **Build:** per slice — Anas runs the test red, writes the code, goes green; you check
   the red reason against the lesson's expected output, review, and confirm the commit.
4. **Review:** Anas runs `/code-review`, refactors, opens the PR (`Closes #N`); you review.
5. **Close (automatic, unasked):** append the lesson's Wrap-up, **write the
   `LEARNING-NOTES.md` entry yourself** (short, plain, human — Anas's voice), **switch
   Current status below to the next ticket**, write a learning record if there was real
   evidence, update `docs/learning/system-tour.mjs` if a request, key, table or topic
   changed, add the ticket's rule cards (`how-it-works.mjs`) and interview questions
   (`interview.mjs`), rebuild the site. Anas reviews, commits it on the branch, then merges. Weekly: Anas does one round in the site's **Review** tab.

## Current status

- **Sprint:** 2 — "Seat Map & Atomic Holds" (Nov 25 – Dec 8, 2026) → [`docs/process/sprints/SPRINT-02.md`](docs/process/sprints/SPRINT-02.md). Sprint 1 finished 10 of 23 points
- **Active track:** backend. The frontend F-track (ADR-0006) is done: every ticket through F406 merged by 17 Nov 2026; what is left is in Carried forward in `docs/process/FRONTEND-TICKETS.md`. The frontend changes only after the backend is done (second table in `docs/process/FRONTEND-DEVIATIONS.md`)
- **Re-plan:** issue #39 (16 Nov 2026) resolved D-1 to D-9 into the backend docs: 60,560 Seats, layout-not-Seats in Postgres, Block strings in Redis, new Tier names, Admission Cap, Sprints 6–8 renumbered
- **Scope review:** 25 Nov 2026 cut 15 points (265 left to M3) and changed admission (ADR-0009): see *Scope review* in ROADMAP. The pace is decided at the Sprint 2 Review (Dec 8)
- **Active ticket:** TKT-104 — Seat Map Generator: 120 Blocks, 60,560 Seats, idempotent. Two lessons, one per slice: `TKT-104-1` (the stadium as pure Java), `TKT-104-2` (Base Prices from configuration + storing it once). TKT-103 is done (PR #47)
- **CI and `main`:** the repo is **public** (TKT-102 Slice 4). Ruleset `main`: PR required, `build` check required, no force push or deletion. Every change to `main` goes through a PR with a green `build`, docs included
- **Target:** M2 Portfolio MVP by end of Sprint 8 (Mar 2, 2027); **M3 = done** (May 11, 2027) — see ROADMAP
- **Open decisions:** none (new decisions become ADRs via `/grill-with-docs`)

_Update these lines at the start and end of every ticket._

## Stack

Java 21 · Spring Boot 4.1.x (ADR-0004) · Maven multi-module · PostgreSQL + Flyway ·
Redis (Lettuce, Lua) · Kafka (KRaft) · Spring Cloud Gateway (WebFlux) · JUnit 5 ·
AssertJ · jqwik · Testcontainers · Docker Compose · Kubernetes · Next.js + TypeScript.

## Services (5 deployables)

| Service | Owns | Style |
|---|---|---|
| `gateway` | routing, JWT check, Waiting Room, Draw, Admission Token, rate limits, SSE | reactive filter pipeline, Redis only |
| `identity` | users, fake-OTP Verified Identity, Device, Purchase Limit, JWT | layered MVC |
| `catalog` | Match, Team, Importance, real fixtures | hexagonal + anti-corruption layer |
| `inventory` | Seat Map, Block, Seat State, Hold, Run, Allocator, **Pricing**, Quote | DDD, pure domain, Redis+Lua arbiter (no port, ADR-0005) |
| `ticketing` | Order, Payment, Saga, Outbox, Ticket, Rotating Credential, Scan Ledger | DDD + saga orchestration |

⭐ Stretch (after M3): live score, demand pricing, Resale, PDF tickets, Souvenir, Fraud Ring Detection, Bot Risk.

## Repo map

```
CLAUDE.md  GLOSSARY.md  pom.xml  docker-compose.yml
contracts/                 shared event records (no Spring)
services/<service>/        one Maven module per service
frontend/stadium-site/     Next.js app (F-track, ADR-0006)
infra/k8s/                 manifests (from Sprint 13)
docs/architecture/         ARCHITECTURE (incl. events + endpoints), DESIGN, DATA-MODEL
docs/adr/                  architecture decision records
docs/process/              HOW-WE-WORK, ROADMAP (incl. stretch + icebox), sprints/SPRINT-NN.md
docs/learning/             LEARNING-NOTES (Anas), lessons/, records/, RESOURCES (Claude), system-tour.mjs (System tab), how-it-works.mjs, interview.mjs, build.mjs → index.html
.claude/skills/            tdd, grilling, domain-modeling, codebase-design, grill-with-docs, improve-codebase-architecture, …
```

## Read-when index

| When the task involves… | Read |
|---|---|
| which service owns what, infra | `docs/architecture/ARCHITECTURE.md` |
| how a problem is solved (holds, saga, QR, queue, pricing) | `docs/architecture/DESIGN.md` |
| tables, Redis keys, Lua inputs | `docs/architecture/DATA-MODEL.md` |
| Kafka topics, HTTP endpoints | `docs/architecture/ARCHITECTURE.md` §10–11 |
| which screen calls which endpoint, mock layer | `docs/architecture/FRONTEND.md` |
| the 3D stadium and booking experience | `.claude/skills/animation.md` |
| frontend choices the backend must absorb | `docs/process/FRONTEND-DEVIATIONS.md` |
| frontend tickets: what each delivered, status, what is carried forward | `docs/process/FRONTEND-TICKETS.md` |
| the ticket loop, tests, git, review, skills | `docs/process/HOW-WE-WORK.md` |
| tickets of a sprint, roadmap, stretch | `docs/process/sprints/`, `docs/process/ROADMAP.md` |
| why something was decided | `docs/adr/` |
| a domain word | `GLOSSARY.md` |

## Vocabulary

`GLOSSARY.md` is law. Use its words in packages, classes, tables, topics and commits.
No synonyms (it is a **Hold**, never a reservation; a **Fan**, never a customer).
If a new term appears, add it to the glossary in the same PR.

## Conventions

- **Packages:** `com.stadium.<service>.<seam>` — split by seam, not by layer
  (`domain/`, `pricing/`, `application/`, `adapter/web|redis|persistence|kafka/`).
- **Domain code is pure:** no Spring, no I/O, no annotations in `domain/` or `pricing/`.
- **Branches:** `feature/TKT-###-slug` · `fix/…` · `chore/…` (Anas creates them; you check the name)
- **Commits:** `type(scope): subject` — scope = `inventory|catalog|gateway|ticketing|identity|contracts|infra|frontend|docs` (Anas writes them; you review)
- **Errors:** RFC 9457 `ProblemDetail` responses.
- **Money:** `BigDecimal` for calculation, rounded HALF_EVEN to minor units; compare with `compareTo`.

## Never

- Call an external API on a user request path.
- Write to Postgres on the hold path (holds are Redis-only).
- Build Redis keys inside Lua, or use keys without the `match:{<id>}:` hash tag.
- Expose JPA entities from controllers.
- Put `@Data` or `@Setter` on an entity (`lombok.config` refuses both), or `EnumType.ORDINAL` anywhere.
- Recompute a price after a Quote exists.
- Put the rotating QR code in a PDF.
- Store card numbers or raw IPs.
- Write implementation before its failing test has been run.
- Hand Anas a full `pom.xml`, or finished backend code outside a lesson's closed Solution box
  (starter code and config in a step are fine; the Solution box comes after his own try).
- Use a raw colour, font or easing in `frontend/` that is not a design-system token.
- Put more than four Seats in a Hold, or compute a price in the frontend.

## Commands

Run from the repository root.

```bash
./mvnw clean verify                              # build every module + all tests
./mvnw -pl services/inventory spring-boot:run    # inventory on :8081 → /actuator/health
node docs/learning/build.mjs                     # rebuild the learning site
```

Frontend, from `frontend/stadium-site`:

```bash
npm run dev          # the app on :3000, on the mock layer unless API_BASE_URL is set
npm test             # vitest: API client, mock layer, domain helpers
npm run lint && npm run typecheck && npm run build
```

`docker compose up -d` starts the local Postgres (tests don't need it: they use Testcontainers).
