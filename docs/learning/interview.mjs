// "Interview": likely questions about what each ticket built, in the Review tab of the
// learning site. Written from the lessons and the official docs in RESOURCES.md, not from
// any company's real question list. The close step of every ticket adds its set
// (HOW-WE-WORK, Phase 5).
//
// kind: explain (walk through your code) · why (this, not that) · change (do it live) ·
//       bug (find it) · concept (what happens behind the scenes)
// Text may use `code` and **bold**. `after` marks a question about work not built yet.

export const kinds = {
  explain: "Explain your code",
  why: "Why this, not that",
  change: "Change it live",
  bug: "Find the bug",
  concept: "Behind the scenes",
};

export const sets = [
  {
    ticket: "TKT-101", title: "Walking skeleton: root POM + inventory",
    questions: [
      { kind: "explain", q: "Your root `pom.xml` is both an aggregator and a parent. What is the difference?",
        a: "**Aggregator** (`<modules>`) says *what to build*: one command at the root runs on every module, in dependency order (the reactor). **Parent** (`<parent>` in the child) says *what to inherit*: properties, dependency versions, plugin config. They are independent; our root plays both roles." },
      { kind: "why", q: "Why does the service POM declare dependencies without versions?",
        a: "Boot's parent imports `spring-boot-dependencies`, a long list of versions tested together. Leaving the version out takes that tested version. Writing one overrides it and can mix incompatible libraries." },
      { kind: "concept", q: "What does `@SpringBootApplication` actually do?",
        a: "It is three annotations: `@SpringBootConfiguration` (this class is configuration), `@ComponentScan` (find components from this package down) and `@EnableAutoConfiguration` (load Boot's auto-configuration classes, each guarded by conditions)." },
      { kind: "concept", q: "How does adding a starter \"switch on\" a feature?",
        a: "A starter brings libraries. Auto-configuration classes check conditions like `@ConditionalOnClass` (is Tomcat on the classpath?) and `@ConditionalOnMissingBean` (did you define your own?). New classes on the classpath make the conditions pass, so the beans are created. `--debug` prints the report." },
      { kind: "why", q: "Boot 4: why `spring-boot-starter-webmvc` and not the old `-web`, and why use starters at all?",
        a: "Boot 4 splits auto-configuration into one module per technology, and `-web` was renamed `-webmvc`. A raw library on the classpath may no longer switch anything on; the starter brings the matching auto-configuration module." },
      { kind: "explain", q: "What does `/actuator/health` return, and who uses it?",
        a: "The combined health: `UP` → 200, `DOWN` → 503. Load balancers and Kubernetes probes read the status code to decide whether to send traffic. By default you see only the overall status, not the components." },
      { kind: "bug", q: "The app keeps starting on port 8080 although `application.yaml` has `service:` / `port:8081`. Why?",
        a: "Two YAML mistakes: the key is `server`, not `service`, and YAML needs a space after the colon (`port: 8081`). Spring ignores keys it doesn't know, so nothing fails; it just uses the default." },
      { kind: "concept", q: "In Boot 4, how does your test call the real running server?",
        a: "`@SpringBootTest(webEnvironment = RANDOM_PORT)` starts the real Tomcat on a free port, and `RestTestClient` (with `@AutoConfigureRestTestClient`) calls it over HTTP. Old tutorials use `TestRestTemplate` or MockMvc, which need extra setup in Boot 4." },
    ],
  },
  {
    ticket: "TKT-102", title: "CI on every pull request",
    questions: [
      { kind: "explain", q: "Walk me through what happens when you open a pull request.",
        a: "GitHub reads `.github/workflows/ci.yml`, starts a fresh Linux runner, checks out the PR **merged into `main`**, sets up Java 21, restores the Maven cache and runs `./mvnw -B verify`. The result shows on the PR as the `build` check." },
      { kind: "concept", q: "Is the PR build a build of your branch?",
        a: "No. For `pull_request`, GitHub builds the merge of your branch into today's `main`. So it tests what `main` would become, not just your branch tip." },
      { kind: "bug", q: "CI fails at once with `./mvnw: Permission denied`, but it works on your Windows laptop. Why?",
        a: "Windows doesn't keep the executable bit, Linux needs it. Git stores it as the file mode: `git update-index --chmod=+x mvnw` changes `100644` to `100755` without changing the content." },
      { kind: "why", q: "What is the difference between a status check and a ruleset?",
        a: "A check **reports** red or green. A ruleset **enforces**: `main` needs a PR and a green `build` check before merging. The ruleset finds the check by its job id, not the workflow's name." },
      { kind: "concept", q: "Why did the first run on `main` miss the cache your PR had just saved?",
        a: "Caches are scoped per branch: a branch can read its own and its base branch's, not another PR's. The first run on `main` misses and saves its own." },
      { kind: "why", q: "Why does CI need Docker for your tests?",
        a: "The integration tests start a real Postgres with Testcontainers. GitHub's Linux runners have Docker, so the same tests run there as on the laptop." },
      { kind: "change", q: "How would you make CI also run on every push to a `release/*` branch?",
        a: "Add the branch pattern under `on: push: branches:` in the workflow. Triggers are just YAML; nothing else needs switching on." },
    ],
  },
  {
    ticket: "TKT-103", title: "Postgres + Seat Map schema + overselling backstop",
    questions: [
      { kind: "why", q: "Why don't you store one row per Seat?",
        a: "60,560 rows per Match that never change, and the layout already describes them. Creating a Seat row when a Fan clicks would write Postgres on the hold path and race. So Postgres stores 120 Block rows with their Seats per Row, and only real sales get a row (ADR-0007)." },
      { kind: "explain", q: "How does the database stop the same Seat being sold twice?",
        a: "A partial unique index: `UNIQUE (match_id, seat_id) WHERE status = 'SOLD'`. A second SOLD row for the same Seat is refused with 23505. Under concurrency the second insert waits for the first transaction, then fails, so it can't slip through." },
      { kind: "why", q: "Why a **partial** unique index and not a plain `UNIQUE`?",
        a: "A plain one would also refuse a SOLD claim after a CANCELLED one, and a cancelled Seat must be sellable again. The `WHERE` keeps only SOLD rows in the index." },
      { kind: "bug", q: "`214-R07-5` and `214-R07-05` were both accepted as SOLD. What went wrong?",
        a: "The index compares text, and the CHECK allowed one or two digits, so one Seat had two spellings. The fix: exactly two digits (`[0-9]{2}`), one spelling per Seat." },
      { kind: "concept", q: "Boot 4: you added `flyway-core` and the migrations never ran. Why?",
        a: "Boot 4 needs `spring-boot-starter-flyway` to bring Flyway's auto-configuration. With only the library nothing runs, silently. Postgres also needs `flyway-database-postgresql`." },
      { kind: "why", q: "Why must a migration never be edited after it ran?",
        a: "Flyway stores each migration's checksum. A changed file no longer matches, and the app refuses to start. Changes go in a new migration (V2)." },
      { kind: "concept", q: "You call `save()`, then `findById()` in the same transaction, and your test passes even though the INSERT is wrong. How?",
        a: "Hibernate keeps objects in the persistence context and sends SQL at flush. `findById` returned the same object from memory without asking Postgres. A real round trip needs `flush()` and `clear()`." },
      { kind: "why", q: "Why `EnumType.STRING` and never `ORDINAL`?",
        a: "`ORDINAL` stores the position (`CLUB` = 1). Reorder or insert an enum value and every stored row means something else. `STRING` stores `'CLUB'`, which survives reordering." },
      { kind: "concept", q: "What does `@ServiceConnection` do in your tests?",
        a: "It reads the Testcontainers Postgres's real host, port and password and publishes them as connection details. Boot prefers those over `spring.datasource.*`, so tests never touch your Compose database." },
      { kind: "why", q: "Why `@Getter` but never `@Setter` or `@Data` on an entity?",
        a: "Hibernate fills fields by reflection, so it doesn't need setters. Setters let any code change an id or a Tier. `@Data` also adds `equals`/`hashCode` on every field, which breaks Hibernate's tracking. `lombok.config` makes the compiler refuse both." },
    ],
  },
  {
    ticket: "TKT-104", title: "Seat Map Generator (lesson 1: the stadium as pure Java)",
    questions: [
      { kind: "explain", q: "Walk me through `Stadium.seatMapFor`.",
        a: "Two loops: for each of the three Levels (`LEVELS`), for each position 0–39. Each Block gets its id (first digit + position + 1 in two digits), its Side from `sideOf(position)` and its Rows from `rowSeatsOf(level)`. 3 × 40 = 120 Blocks go into a `SeatMap`." },
      { kind: "explain", q: "How do you compute the Seats in each Row?",
        a: "Each Level has a front width, a back width and a number of Rows. Row `r` (from 0) gets `round(front + (back − front) × r / (rows − 1))`, so the Rows grow evenly. Club: 22 at the front, 25 at the back, 282 in all." },
      { kind: "bug", q: "Your stadium has 59,400 Seats instead of 60,560. What is the first thing you check?",
        a: "Integer division. `(back − front) * row / (rows − 1)` with all `int`s drops the fraction before rounding: `3 × 6 / 11 = 1`. Cast one value to `double` before dividing and round last." },
      { kind: "explain", q: "How does `sideOf` find a Block's side?",
        a: "It walks the four Sides in order (west 12, north 8, east 12, south 8) and keeps the position where each starts. The first Side whose end is past the position is the answer; `position − start` is how far along it. 13 → NORTH, index 1." },
      { kind: "why", q: "Why is the domain pure Java, with no Spring and no database?",
        a: "The rules are fixed arithmetic, used on every hold request, so they must be fast and easy to test. Pure code gives the same result for the same arguments and runs in milliseconds without Docker. Storing and configuration live in the application layer." },
      { kind: "why", q: "Why are the Base Prices a parameter of `seatMapFor` instead of read from YAML inside it?",
        a: "Reading YAML would make the domain depend on Spring. As a parameter, the domain is told the prices, and the same arguments always give the same Seat Map." },
      { kind: "why", q: "Why do your tests list Block 214's Rows as literal numbers instead of computing them with the formula?",
        a: "A test that repeats the formula is wrong in the same way as the code and stays green. The expected numbers come from an independent source (the API example and the frontend), so a wrong formula fails." },
      { kind: "change", q: "The club adds a fourth Level, 40 Blocks numbered 401–440, 10 Rows of 30 Seats. What do you change?",
        a: "One more `LevelShape` in `LEVELS` (and a `Level` value). The loop doesn't change. The database CHECKs on `level` and the Seat-id regex need a new migration, and `LAYOUT_VERSION` becomes `stadium-v2`." },
      { kind: "change", q: "The north and south sides get 10 Blocks each instead of 8. What breaks?",
        a: "`SIDES` changes, so there are 44 positions: `BLOCKS_PER_LEVEL`, the `position BETWEEN 0 AND 39` CHECK, Block numbers and the Tier rule's \"two at each end\" all need review. The tests with literal positions fail first, which is what you want." },
      { kind: "concept", q: "What is `LAYOUT_VERSION` for?",
        a: "It records which Stadium rules built a Seat Map. Each Match keeps its own Block rows, so an old Match stays correct after the rules change, and the label explains why two Matches differ. It's not the Flyway version and not the app version." },
      { kind: "explain", q: "What will `offsetOf(\"214-R07-12\")` return, and why does Redis need it?", after: "TKT-104-1, Step 10",
        a: "147: the 136 Seats in Rows 1–6 plus 11. Redis keeps a Block as one string with a letter per Seat, and a Lua script changes the letter at that place." },
    ],
  },
];
