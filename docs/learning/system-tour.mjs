// The System tab of the learning site: architecture, the purchase simulation and the visuals.
// build.mjs puts this data into index.html and adds each ticket's status from the roadmap.
//
// Keep it true: a ticket that changes a request, a Redis key, a table or a Kafka topic
// updates this file in the same PR (HOW-WE-WORK, Phase 5). Every step names the doc it
// comes from. Text may use `code` and **bold**.

// ── The architecture ───────────────────────────────────────────────────────
// Boxes on a 1000 × 600 canvas. kind: actor | edge | service | store | bus | external
export const nodes = [
  { id: "feed", label: "Football-Data", sub: "real fixtures", kind: "external", x: 20, y: 15, w: 150, h: 55 },
  { id: "browser", label: "Fan's browser", sub: "Next.js app", kind: "actor", x: 330, y: 15, w: 160, h: 55 },
  { id: "admin", label: "Admin", sub: "curl, later a screen", kind: "actor", x: 510, y: 15, w: 160, h: 55 },
  { id: "steward", label: "Steward", sub: "scanner at the gate", kind: "actor", x: 830, y: 15, w: 150, h: 55 },
  { id: "gateway", label: "gateway", sub: "the only door: JWT · Waiting Room · Draw · Admission · SSE", kind: "edge", x: 170, y: 110, w: 660, h: 65 },
  { id: "rgw", label: "Redis", sub: "gateway: queue", kind: "store", x: 850, y: 110, w: 130, h: 65 },
  { id: "identity", label: "identity", sub: "sign-in · Purchase Limit", kind: "service", x: 20, y: 235, w: 205, h: 70 },
  { id: "catalog", label: "catalog", sub: "Matches · fixtures", kind: "service", x: 270, y: 235, w: 205, h: 70 },
  { id: "inventory", label: "inventory", sub: "Seat Map · Holds · prices", kind: "service", x: 525, y: 235, w: 205, h: 70 },
  { id: "ticketing", label: "ticketing", sub: "Orders · saga · Tickets", kind: "service", x: 775, y: 235, w: 205, h: 70 },
  { id: "pg-identity", label: "Postgres", sub: "identity_db", kind: "store", x: 20, y: 375, w: 90, h: 60 },
  { id: "pg-catalog", label: "Postgres", sub: "catalog_db", kind: "store", x: 270, y: 375, w: 90, h: 60 },
  { id: "pg-inventory", label: "Postgres", sub: "inventory_db", kind: "store", x: 525, y: 375, w: 90, h: 60 },
  { id: "redis-inv", label: "Redis", sub: "the arbiter", kind: "store", x: 640, y: 375, w: 90, h: 60 },
  { id: "pg-ticketing", label: "Postgres", sub: "ticketing_db", kind: "store", x: 775, y: 375, w: 90, h: 60 },
  { id: "psp", label: "Payment", sub: "mock PSP", kind: "external", x: 890, y: 375, w: 90, h: 60 },
  { id: "kafka", label: "Kafka", sub: "events between services, keyed by Match", kind: "bus", x: 20, y: 500, w: 960, h: 50 },
];

// What each box is, shown when you click it on the Architecture page.
export const owners = {
  browser: { owns: "The screens: Waiting Room, the 3D stadium, \"Your seats\", checkout, My Tickets.", why: "Built first on a mock layer (ADR-0006); later it talks only to the gateway.", tickets: ["TKT-704", "TKT-802"] },
  admin: { owns: "Generates Seat Maps, runs Warmup, sets Price Overrides, watches the heatmap.", why: "Every Admin path starts with `/admin`, so one gateway rule guards them all.", tickets: ["TKT-604", "TKT-1203"] },
  steward: { owns: "Scans Tickets at the gate on match day.", why: "The first scan wins; a second one is a Dispute.", tickets: ["TKT-1102", "TKT-1103"] },
  feed: { owns: "Real fixtures, fetched once a day.", why: "Never called while a Fan waits: a copy is stored so the site works when the provider is down.", tickets: ["TKT-402", "TKT-901"] },
  gateway: { owns: "Routing, JWT check, Waiting Room, Draw, Admission Token, rate limits, every SSE stream.", why: "The crowd is stopped **here**, at the edge, so 100,000 Fans never reach the databases. Reactive (WebFlux), no database, Redis only.", tickets: ["TKT-603", "TKT-701", "TKT-702", "TKT-801"] },
  rgw: { owns: "The Waiting Room: registrants, the Draw's order, who is admitted and until when.", why: "A separate Redis, so the queue never competes with the Seat arbiter.", tickets: ["TKT-701", "TKT-702"] },
  identity: { owns: "Fans, Admin, Stewards, the fake one-time code, Verified Identity, Devices, the Purchase Limit ledger, JWTs.", why: "Mostly simple data, so a plain layered MVC service.", tickets: ["TKT-604", "TKT-1001", "TKT-1003"] },
  catalog: { owns: "Competitions, Teams, Matches, Importance, real fixtures.", why: "Its difficulty is at its edges (a foreign API), so hexagonal with an anti-corruption layer.", tickets: ["TKT-401", "TKT-403", "TKT-901"] },
  inventory: { owns: "Seat Map, Blocks, Seat State, Holds, Runs, the Allocator, pricing and Quotes.", why: "The heart. Pure Java rules (`domain/`), Redis + Lua for atomic Holds, Postgres for the layout and the sales.", tickets: ["TKT-103", "TKT-104", "TKT-202", "TKT-405"] },
  ticketing: { owns: "Orders, Payment Attempts, Idempotency Keys, the Confirmation Saga, Outbox, Tickets, Rotating Credentials, Scan Ledger.", why: "Money and the right to enter are written in **one** local transaction, so \"charged but no Ticket\" cannot happen.", tickets: ["TKT-502", "TKT-505", "TKT-602"] },
  "pg-identity": { owns: "users, verified_identities, devices, purchase_limits.", why: "One database per service.", tickets: ["TKT-604"] },
  "pg-catalog": { owns: "competitions, teams, matches, sync_state, outbox.", why: "The local copy of the fixtures.", tickets: ["TKT-401"] },
  "pg-inventory": { owns: "seat_maps, blocks (120 per Match), seat_claims (one per sale), outbox.", why: "The layout, not the Seats (ADR-0007). The partial unique index is the overselling backstop.", tickets: ["TKT-103", "TKT-104"] },
  "redis-inv": { owns: "One string per Block (`A`/`H`/`S` per Seat), Holds, the expiry clock, Occupancy, Quotes.", why: "Lua scripts run one at a time, so a Hold of 4 Seats is all-or-nothing (ADR-0001, ADR-0008). AOF every second + a replica.", tickets: ["TKT-106", "TKT-202", "TKT-203"] },
  "pg-ticketing": { owns: "orders, payment_attempts, idempotency_keys, saga_instances, tickets, scan_ledger, outbox.", why: "Holds money and the right to enter: the strictest backups.", tickets: ["TKT-502", "TKT-503", "TKT-505"] },
  psp: { owns: "Authorize and capture a payment. A mock first.", why: "Behind a port with two adapters: mock and Stripe test mode (ADR-0005).", tickets: ["TKT-504"] },
  kafka: { owns: "Facts other services need: `match.scheduled`, `seat.held`, `seat.sold`, `order.confirmed`…", why: "Keyed by Match, so one Match's events stay in order. Money events go through an Outbox; `seat.held` may be lost (it only colours a Seat).", tickets: ["TKT-305", "TKT-601"] },
};

// Which services a ticket mostly builds, for the progress view.
export const ticketArea = {
  inventory: ["TKT-103", "TKT-104", "TKT-105", "TKT-106", "TKT-201", "TKT-202", "TKT-203", "TKT-204", "TKT-205", "TKT-301", "TKT-302", "TKT-303", "TKT-304", "TKT-305", "TKT-404", "TKT-405", "TKT-501", "TKT-703"],
  catalog: ["TKT-401", "TKT-402", "TKT-403", "TKT-901", "TKT-903"],
  ticketing: ["TKT-502", "TKT-503", "TKT-504", "TKT-505", "TKT-601", "TKT-602", "TKT-1101", "TKT-1102", "TKT-1104"],
  gateway: ["TKT-603", "TKT-701", "TKT-702", "TKT-801", "TKT-1005", "TKT-1202"],
  identity: ["TKT-604", "TKT-1001", "TKT-1002", "TKT-1003", "TKT-1004"],
  browser: ["TKT-704", "TKT-802", "TKT-1103", "TKT-1203"],
  platform: ["TKT-100", "TKT-101", "TKT-102", "TKT-803", "TKT-1201", "TKT-1204", "TKT-1301", "TKT-1302", "TKT-1303", "TKT-1304", "TKT-1305"],
};

export const numbers = [
  ["60,560", "Seats per Match, in 120 Blocks on 3 Levels"],
  ["15,140", "buyers at least (4 Seats each at most)"],
  ["100,000", "Fans in the Waiting Room"],
  ["10,000", "admitted at once (the Admission Cap), 200 a second"],
  ["8 min", "a Hold, to pay"],
  ["10 min", "to choose, paused during a Hold; 3 Holds"],
];

export const rules = [
  ["Queue at the edge", "The gateway lets in 10,000 at a time. The crowd is a queueing problem, not a database problem.", "DESIGN §1"],
  ["Redis decides, Postgres backs it up", "Lua holds Seats atomically; a unique index in Postgres refuses a second sale even if Redis is wrong.", "DESIGN §2"],
  ["No Postgres on the hold path", "A Hold lives only in Redis, so the busiest request never waits for a disk.", "ADR-0001"],
  ["Store the layout, not the Seats", "120 Block rows per Match; a Seat is worked out from its Block.", "ADR-0007"],
  ["Calls only inside the saga", "Services talk by Kafka events, except the Confirmation Saga, which needs answers now.", "ARCHITECTURE §6"],
  ["Money never half-done", "Order, payment, Tickets and the Outbox are one transaction; every saga step has an undo.", "DESIGN §4"],
];

// ── The simulation ─────────────────────────────────────────────────────────
// One Fan buys 214-R07-12 and 214-R07-13 (offsets 147 and 148 in Block 214's string,
// characters 11 and 12 of Row 7). Each step: the boxes that work, the messages (from, to,
// what), the exact message, a plain explanation, the tickets that build it, the doc, and
// what changes in the state panels (`set`, merged into the state before it).

export const initialState = {
  admission: { phase: "—", left: "—", holds: 0, note: "not registered" },
  row7: null,
  occ: null,
  hold: null,
  order: null,
  limit: 0,
  claims: [],
  tickets: [],
  events: [],
};

export const steps = [
  {
    id: "scheduled", title: "A Match is scheduled", nodes: ["feed", "catalog", "pg-catalog", "kafka"],
    arrows: [["feed", "catalog", "daily fixture sync"], ["catalog", "pg-catalog", "INSERT match + outbox row"], ["catalog", "kafka", "match.scheduled"]],
    msg: `catalog_db, one transaction:
  INSERT INTO matches (id, home, away, kickoff_at, booking_opens_at) VALUES (1, …)
  INSERT INTO outbox (event_type, payload) VALUES ('match.scheduled', {"matchId":1, …})

then the Outbox publisher → Kafka topic match.scheduled, key 1`,
    text: "Weeks before the sale, `catalog` stores the Match and, **in the same transaction**, an Outbox row. A publisher later sends it to Kafka. If the service crashes in between, the row is still there, so the event is never lost.",
    tickets: ["TKT-401", "TKT-402", "TKT-403"], doc: "ARCHITECTURE §10",
  },
  {
    id: "generated", title: "inventory builds the Seat Map", nodes: ["kafka", "inventory", "pg-inventory", "redis-inv"],
    arrows: [["kafka", "inventory", "match.scheduled"], ["inventory", "pg-inventory", "1 Seat Map + 120 Blocks"], ["inventory", "redis-inv", "Warmup: 120 strings"]],
    msg: `Stadium.seatMapFor(1, basePrices)            → 120 Blocks, 60,560 Seats (pure Java)
INSERT INTO seat_maps … ON CONFLICT (match_id) DO NOTHING   → 1 row
INSERT INTO blocks … ×120                     → one JDBC batch

Warmup (one MULTI/EXEC):
  match:{1}:states:214 = "AAAA…A"   (282 letters)   … ×120
  match:{1}:occupancy  = available 60560, held 0, sold 0`,
    text: "This is **your current ticket**. The rules of the stadium build 120 Blocks; Postgres stores them once, even if the event comes twice. Warmup then writes one string of `A`s per Block into Redis: every Seat is available.",
    tickets: ["TKT-104", "TKT-106", "TKT-404"], doc: "DATA-MODEL §1–2",
    set: { row7: "AAAAAAAAAAAAAAAAAAAAAAAA", occ: [60560, 0, 0] },
  },
  {
    id: "signin", title: "The Fan signs in", nodes: ["browser", "gateway", "identity", "pg-identity"],
    arrows: [["browser", "gateway", "POST /auth/otp/verify"], ["gateway", "identity", ""], ["identity", "pg-identity", "verified identity"], ["identity", "browser", "JWT"]],
    msg: `POST /auth/otp/request   { "mobile": "+34 6…" }      → the code is printed on the console (fake)
POST /auth/otp/verify    { "code": "482913" }
← 200  { "token": "eyJ…" }     a JWT: fanId 1001, role FAN`,
    text: "One phone number = one **Verified Identity**. That's what the queue and the four-Seat limit count, so 50 browser tabs still get one place.",
    tickets: ["TKT-604"], doc: "DESIGN §5",
    set: { admission: { phase: "NOT_JOINED", left: "—", holds: 0, note: "signed in" } },
  },
  {
    id: "register", title: "Joins the Waiting Room", nodes: ["browser", "gateway", "rgw"],
    arrows: [["browser", "gateway", "POST /waiting-room/1/register"], ["gateway", "rgw", "SADD registrants"]],
    msg: `POST /waiting-room/1/register        Authorization: Bearer eyJ…
  SADD waitroom:{1}:registrants 1001
← 200 { "phase": "WAITING", "waiting": 81234, "drawAt": "…T10:00Z" }`,
    text: "The **Registration Window** opens about 24 hours before booking. Joining at T-23h or at T-1min makes no difference: everyone who registered gets the same chance in the Draw.",
    tickets: ["TKT-701"], doc: "DESIGN §1",
    set: { admission: { phase: "WAITING", left: "—", holds: 0, note: "81,234 waiting" } },
  },
  {
    id: "draw", title: "Booking opens: the Draw", nodes: ["gateway", "rgw"],
    arrows: [["gateway", "rgw", "shuffle into a sorted set"]],
    msg: `at bookingOpensAt:
  every registrant gets a random drawn position
  ZADD waitroom:{1}:queue  10412 1001   … (one entry per Fan)
late joiners go to the back`,
    text: "The **Draw** puts everyone in a random order. Being 40 ms faster, or having 20 tabs, is worth nothing. Fan 1001 is number 10,412.",
    tickets: ["TKT-701"], doc: "DESIGN §1",
    set: { admission: { phase: "QUEUED", left: "—", holds: 0, note: "drawn 10,412 · place 412" } },
  },
  {
    id: "waiting", title: "Waiting, with one number for everyone", nodes: ["browser", "gateway", "rgw"],
    arrows: [["rgw", "gateway", "serving = 10000"], ["gateway", "browser", "SSE: now serving"]],
    msg: `GET /waiting-room/1/position          (an SSE stream)
event: status
data: { "phase": "QUEUED", "position": 412, "drawnPosition": 10412, "admittedPerSecond": 200 }

your place = drawnPosition − serving = 10412 − 10000 = 412`,
    text: "The gateway broadcasts **one** number, \"now serving up to N\", to every open stream. Each browser works out its own place. 100,000 Fans cost one message per change, not 100,000 different ones.",
    tickets: ["TKT-701", "TKT-702"], doc: "DESIGN §1",
  },
  {
    id: "admitted", title: "Admitted: 10 minutes to choose", nodes: ["browser", "gateway", "rgw"],
    arrows: [["gateway", "rgw", "ZADD admitted"], ["gateway", "browser", "phase ADMITTED"]],
    msg: `ZADD waitroom:{1}:admitted 1001 <now + 10 min>     (fewer than 10,000 live → let in)
event: status
data: { "phase": "ADMITTED", "drawnPosition": 10412, "admissionExpiresAt": "…T12:10Z" }`,
    text: "At most **10,000** are inside at once, let in at 200 a second. The Fan has 10 minutes to choose and 3 Holds (ADR-0009).",
    tickets: ["TKT-702"], doc: "ADR-0009",
    set: { admission: { phase: "ADMITTED", left: "10:00", holds: 0, note: "the clock runs" } },
  },
  {
    id: "seatmap", title: "The browser loads the stadium", nodes: ["browser", "gateway", "inventory", "pg-inventory"],
    arrows: [["browser", "gateway", "GET /matches/1/seatmap"], ["gateway", "inventory", ""], ["inventory", "pg-inventory", "120 Blocks"], ["inventory", "browser", "120 Blocks + rowSeats"]],
    msg: `GET /matches/1/seatmap
← 200 { "matchId": 1, "currency": "EUR", "seatCount": 60560,
        "blocks": [ { "id": "214", "level": "CLUB", "side": "NORTH", "tier": "VIP_2",
                      "basePrice": "180.00", "rowSeats": [22,22,23,23,23,23,24,24,24,24,25,25] }, … ] }`,
    text: "The layout never changes, so it is cached hard. The browser draws all 60,560 Seats from 120 lists of numbers: no Seat table anywhere.",
    tickets: ["TKT-105"], doc: "ARCHITECTURE §11",
  },
  {
    id: "states", title: "…and the live colours", nodes: ["browser", "gateway", "inventory", "redis-inv"],
    arrows: [["browser", "gateway", "GET /matches/1/seat-states"], ["gateway", "inventory", ""], ["inventory", "redis-inv", "MGET 120 keys"], ["inventory", "browser", "120 strings"]],
    msg: `GET /matches/1/seat-states
  MGET match:{1}:states:101 … match:{1}:states:340        (one command, ~60 KB)
← 200 { "matchId": 1, "blocks": { "214": "AAAA…AAAAAAAASSAAAAAAAHHAAAAA…", … } }

then GET /stream/matches/1   (SSE: every change from now on)`,
    text: "Other Fans have been buying for a while, so some Seats are `S` (sold) or `H` (held). Redis keeps them in **the shape the API returns**, so the read is a copy, not a build (ADR-0008).",
    tickets: ["TKT-203", "TKT-801"], doc: "ADR-0008",
    set: { row7: "AAAAAAAASSAAAAAAAHHAAAAA", occ: [60490, 52, 18] },
  },
  {
    id: "choose", title: "The Fan picks two Seats", nodes: ["browser"], arrows: [],
    msg: `browser only, no request yet:
  Your seats: 214-R07-12, 214-R07-13          VIP 2 · 180.00 EUR each before the Quote`,
    text: "Clicking a Seat only adds it to \"Your seats\" in the browser. Nothing is reserved yet, and the 10-minute clock keeps running.",
    tickets: ["TKT-704"], doc: "FRONTEND.md",
    set: { admission: { phase: "ADMITTED", left: "6:00", holds: 0, note: "4 minutes spent choosing" }, mine: true },
  },
  {
    id: "holdreq", title: "\"Hold seats\": the request goes in", nodes: ["browser", "gateway", "rgw", "inventory"],
    arrows: [["browser", "gateway", "POST /matches/1/holds"], ["gateway", "rgw", "admitted? Holds used < 3?"], ["gateway", "inventory", "forward"]],
    msg: `POST /matches/1/holds                Authorization: Bearer eyJ…
{ "mode": "EXPLICIT", "seatIds": ["214-R07-12", "214-R07-13"] }

gateway: admission live ✅   Holds used 0 → counted as 1 before forwarding
inventory (pure Java, TKT-104):
  seatMap.contains("214-R07-12") → true     offsetOf → 147
  seatMap.contains("214-R07-13") → true     offsetOf → 148`,
    text: "The gateway checks the admission and **counts the Hold before forwarding**, so two clicks at once can't both take the last of the 3 Holds. Then `inventory` turns each Seat name into its letter in Block 214's string: `contains` and `offsetOf`, the methods you write in TKT-104.",
    tickets: ["TKT-702", "TKT-104", "TKT-204"], doc: "DESIGN §1–2",
    set: { admission: { phase: "ADMITTED", left: "6:00", holds: 1, note: "counted before forwarding" } },
  },
  {
    id: "lua", title: "Redis holds both Seats, or neither", nodes: ["inventory", "redis-inv"],
    arrows: [["inventory", "redis-inv", "EVALSHA hold_seats"], ["redis-inv", "inventory", "{1}"]],
    msg: `EVALSHA hold_seats  KEYS: occupancy, holds:expiring, seat-holds, hold:7f3a, fan:1001:holds, states:214
                    ARGV: 7f3a, 1001, ttl 480000, now, max 4, "214-R07-12",6,147, "214-R07-13",6,148

inside Redis, nobody else can run in between:
  letter 147 = A ✅  letter 148 = A ✅  → SETRANGE 147 "H", SETRANGE 148 "H"
  HSET seat-holds, HSET hold:7f3a (TTL 8 min), ZADD holds:expiring, occupancy −2 available +2 held
← {1}`,
    text: "This is the heart of the project. Redis runs a Lua script **alone**: it checks both letters and changes both, or changes nothing. 500 Fans clicking the same Seat get exactly one winner. Postgres isn't touched.",
    tickets: ["TKT-202"], doc: "ADR-0001",
    set: { row7: "AAAAAAAASSAHHAAAAHHAAAAA", occ: [60488, 54, 18], hold: { id: "7f3a", until: "12:12" } },
  },
  {
    id: "quote", title: "A fixed price, and the clock pauses", nodes: ["inventory", "redis-inv", "gateway", "rgw", "browser"],
    arrows: [["inventory", "redis-inv", "store Quote (TTL = Hold)"], ["inventory", "gateway", "201 Hold + Quote"], ["gateway", "rgw", "end time + 8 min"], ["gateway", "browser", "201"]],
    msg: `pricing (pure Java): Seat 1 = 180.00 (0 %), Seat 2 = 180.00 − 5 % = 171.00
← 201 { "holdId": "7f3a", "expiresAt": "…T12:12Z",
        "quote": { "quoteId": "q91", "total": "351.00",
                   "lines": [ { "seatId": "214-R07-12", "price": "180.00", "discountPercent": 0 },
                              { "seatId": "214-R07-13", "price": "171.00", "discountPercent": 5 } ] } }

gateway sees the 201: admission end time 12:10 → 12:18   (choosing time paused at 6:00)`,
    text: "The **Quote** is the price the Fan will pay, fixed now and never recalculated (ADR-0002). The second Seat gets the 5 % Group Discount because they sit together. The gateway moves the Fan's end time, so the choosing clock is paused while they pay.",
    tickets: ["TKT-303", "TKT-304", "TKT-702"], doc: "DESIGN §7",
    set: { admission: { phase: "ADMITTED", left: "6:00 ⏸", holds: 1, note: "paused during the Hold" }, hold: { id: "7f3a", until: "12:12", total: "351.00" } },
  },
  {
    id: "held-event", title: "Everyone else sees the Seats turn amber", nodes: ["inventory", "kafka", "gateway", "browser"],
    arrows: [["inventory", "kafka", "seat.held"], ["kafka", "gateway", ""], ["gateway", "browser", "SSE seat-delta (to all)"]],
    msg: `Kafka topic seat.held, key 1:  { "holdId": "7f3a", "seatIds": ["214-R07-12","214-R07-13"] }   best-effort
gateway → Redis pub/sub → every open stream of Match 1:
event: seat-delta
data: { "state": "H", "seatIds": ["214-R07-12", "214-R07-13"] }`,
    text: "Sent straight to Kafka, without an Outbox: writing an Outbox row would put Postgres on the hold path. If this event is lost, a Seat's colour is late until the next full read, and no money moves.",
    tickets: ["TKT-305", "TKT-801"], doc: "ARCHITECTURE §10",
    set: { events: ["seat.held"] },
  },
  {
    id: "order", title: "Pay: the Order is created", nodes: ["browser", "gateway", "ticketing", "inventory", "pg-ticketing"],
    arrows: [["browser", "gateway", "POST /orders"], ["gateway", "ticketing", ""], ["ticketing", "inventory", "read Hold + Quote as Fan 1001"], ["ticketing", "pg-ticketing", "INSERT order PENDING"]],
    msg: `POST /orders     Idempotency-Key: 5d2c…      { "holdId": "7f3a", "method": "CARD" }

saga step 1: GET inventory /matches/1/holds/7f3a  (as Fan 1001)  → the Hold + its Quote (404 if not yours)
INSERT INTO orders (id, hold_id UNIQUE, hold_expires_at, fan_id, amount, status) VALUES (o55, 7f3a, 12:12, 1001, 351.00, 'PENDING')
INSERT INTO idempotency_keys …        a second press of Pay returns this same answer
← 201 { "orderId": "o55", "status": "PENDING" }`,
    text: "The **Confirmation Saga** starts. It copies the Quote's amount, never recomputes it. `UNIQUE(hold_id)` means one Hold makes at most one Order, and the **Idempotency-Key** turns a double click into one Order.",
    tickets: ["TKT-502", "TKT-503", "TKT-505"], doc: "DESIGN §4",
    set: { order: { id: "o55", status: "PENDING", step: "1 of 5" } },
  },
  {
    id: "limit", title: "Saga step 2: the four-Seat limit", nodes: ["ticketing", "identity", "pg-identity"],
    arrows: [["ticketing", "identity", "reserve 2 Seats"], ["identity", "pg-identity", "seats_reserved ≤ 4"]],
    msg: `POST identity /purchase-limits/reserve  { "orderId": "o55", "matchId": 1, "seats": 2 }
UPDATE purchase_limits SET seats_reserved = seats_reserved + 2
  WHERE verified_phone_hash = … AND match_id = 1          CHECK (seats_reserved <= 4)
← 200     (idempotent on orderId: asking twice reserves once)`,
    text: "Across all Orders and accounts, one phone may buy at most 4 Seats per Match. A database `CHECK` enforces it, so a 5th Seat needs a new SIM card.",
    tickets: ["TKT-1003"], doc: "DESIGN §5",
    set: { limit: 2, order: { id: "o55", status: "PENDING", step: "2 of 5" } },
  },
  {
    id: "authorize", title: "Saga step 3: authorize the card", nodes: ["ticketing", "psp", "pg-ticketing"],
    arrows: [["ticketing", "psp", "authorize 351.00"], ["psp", "ticketing", "authorized"], ["ticketing", "pg-ticketing", "payment_attempt"]],
    msg: `PSP authorize  { "amount": "351.00", "currency": "EUR", "idempotencyKey": "5d2c…" }
← AUTHORIZED     (the money is reserved on the card, not taken yet)
INSERT INTO payment_attempts (order_id, status) VALUES (o55, 'AUTHORIZED')`,
    text: "Only **authorize** now. The money is captured in step 5, after the Seats are really sold. That order of steps is what makes \"charged but no Ticket\" impossible.",
    tickets: ["TKT-504", "TKT-505"], doc: "DESIGN §4",
    set: { order: { id: "o55", status: "PENDING", step: "3 of 5", payment: "authorized" } },
  },
  {
    id: "confirm", title: "Saga step 4: the Seats are sold", nodes: ["ticketing", "inventory", "redis-inv", "pg-inventory"],
    arrows: [["ticketing", "inventory", "POST …/holds/7f3a/confirm"], ["inventory", "redis-inv", "confirm_sold: H → S"], ["inventory", "pg-inventory", "INSERT seat_claims ×2 + outbox"]],
    msg: `EVALSHA confirm_sold   ARGV: 7f3a, fan 1001, now, "214-R07-12",6,147, "214-R07-13",6,148
  the Hold is live and is Fan 1001's ✅ → SETRANGE 147 "S", 148 "S"    ← {1, seatIds}

inventory_db, one transaction:
  INSERT INTO seat_claims (match_id, seat_id, block_id, status, order_id, hold_id)
         VALUES (1,'214-R07-12','214','SOLD',o55,7f3a), (1,'214-R07-13','214','SOLD',o55,7f3a)
  INSERT INTO outbox (event_type) VALUES ('seat.sold')

uniq_sold_seat (match_id, seat_id) WHERE status = 'SOLD'   ← refuses a second sale`,
    text: "Redis flips the letters to `S`, then Postgres records the sale. The **partial unique index** you built in TKT-103 is the last line of defence: even if Redis had made a mistake, a second SOLD row for the same Seat is refused.",
    tickets: ["TKT-405", "TKT-103"], doc: "DESIGN §2",
    set: { row7: "AAAAAAAASSASSAAAAHHAAAAA", occ: [60488, 52, 20], hold: null,
           claims: [["214-R07-12", "SOLD", "o55"], ["214-R07-13", "SOLD", "o55"]], order: { id: "o55", status: "PENDING", step: "4 of 5", payment: "authorized" } },
  },
  {
    id: "confirmed", title: "Saga step 5: paid, and two Tickets", nodes: ["ticketing", "psp", "pg-ticketing"],
    arrows: [["ticketing", "psp", "capture"], ["ticketing", "pg-ticketing", "one transaction"]],
    msg: `PSP capture 351.00  ← CAPTURED
ticketing_db, ONE transaction:
  UPDATE orders SET status = 'CONFIRMED' WHERE id = o55
  UPDATE payment_attempts SET status = 'CAPTURED'
  INSERT INTO tickets (order_id, seat_id, status) VALUES (o55,'214-R07-12','VALID'), (o55,'214-R07-13','VALID')
  INSERT INTO outbox (event_type) VALUES ('order.confirmed')`,
    text: "Order, payment, Tickets and the event are written **together**. If anything fails, none of it happened, and the saga undoes the earlier steps (unconfirm the Seats, void the card, release the limit).",
    tickets: ["TKT-505", "TKT-602"], doc: "DESIGN §4",
    set: { order: { id: "o55", status: "CONFIRMED", step: "done", payment: "captured" }, tickets: ["214-R07-12", "214-R07-13"] },
  },
  {
    id: "published", title: "The news goes out", nodes: ["inventory", "ticketing", "kafka", "gateway", "rgw", "browser"],
    arrows: [["inventory", "kafka", "seat.sold"], ["ticketing", "kafka", "order.confirmed"], ["kafka", "gateway", ""], ["gateway", "browser", "SSE: state S"], ["gateway", "rgw", "free the place"]],
    msg: `Outbox publishers (poll, send, mark published):
  seat.sold        { "seatIds": ["214-R07-12","214-R07-13"], "orderId": "o55" }
  order.confirmed  { "orderId": "o55", "fanId": 1001, "amount": "351.00" }
gateway → every browser of Match 1:  event: seat-delta  data: { "state": "S", "seatIds": [ … ] }
gateway sees Order o55 CONFIRMED → ZREM waitroom:{1}:admitted 1001 → the next Fan in the queue gets the place`,
    text: "These events went through an **Outbox**, so they can't be lost. Every Fan's map now shows the two Seats as sold, and the buyer's place inside is given to the next Fan in the queue.",
    tickets: ["TKT-601", "TKT-405", "TKT-801", "TKT-702"], doc: "ARCHITECTURE §10",
    set: { admission: { phase: "NOT_JOINED", left: "—", holds: 1, note: "done: place given to the next Fan" }, events: ["seat.held", "seat.sold", "order.confirmed"] },
  },
  {
    id: "mytickets", title: "The Fan has the Tickets", nodes: ["browser", "gateway", "ticketing", "pg-ticketing"],
    arrows: [["browser", "gateway", "GET /me/tickets"], ["gateway", "ticketing", ""], ["ticketing", "pg-ticketing", "SELECT"], ["ticketing", "browser", "2 Tickets"]],
    msg: `GET /me/tickets
← 200 [ { "ticketId": "t1", "match": 1, "seatId": "214-R07-12", "status": "VALID" },
        { "ticketId": "t2", "match": 1, "seatId": "214-R07-13", "status": "VALID" } ]`,
    text: "**Done: the Fan owns two Tickets.** About 8 minutes from \"admitted\" to here. The next step happens on match day.",
    tickets: ["TKT-602", "TKT-802"], doc: "ARCHITECTURE §11",
  },
  {
    id: "gate", title: "Match day: through the gate", nodes: ["browser", "steward", "ticketing", "pg-ticketing"],
    arrows: [["browser", "steward", "rotating code"], ["steward", "ticketing", "POST /gate/scans"], ["ticketing", "pg-ticketing", "first scan wins"]],
    msg: `the app shows: t1 | counter 58211 | HMAC(ticketSecret, counter)      (changes every 30 s)
POST /gate/scans { "code": "…", "gate": "G3" }
  SETNX scan:{t1}   → first time ✅ ADMITTED
  a screenshot used later → expired code; a second scan → DISPUTE "entered at G3, 18:02"`,
    text: "The code on the phone changes every 30 seconds, so a screenshot is useless. The first scan wins; any later one is a **Dispute** that shows where and when the Ticket entered.",
    tickets: ["TKT-1101", "TKT-1102", "TKT-1103"], doc: "DESIGN §5b",
  },
];

// "What if" paths. A branch starts from the state after main step `after` (1-based).
export const branches = [
  {
    id: "taken", title: "The Seat was just taken", after: 10, back: { label: "Choose again (step 10)", to: 10 },
    steps: [
      {
        id: "taken-lua", title: "Lua finds one Seat already held", nodes: ["inventory", "redis-inv"],
        arrows: [["inventory", "redis-inv", "EVALSHA hold_seats"], ["redis-inv", "inventory", "{0, conflict}"]],
        msg: `letter 147 = A ✅   letter 148 = H ❌  (another Fan, a millisecond earlier)
← {0, "214-R07-13"}       NOTHING was changed: not even 147`,
        text: "**All or nothing.** The script saw a conflict, so it changed neither Seat. The Fan never ends up with half of what they asked for.",
        tickets: ["TKT-202"], doc: "DESIGN §2",
        set: { row7: "AAAAAAAASSAAHAAAAHHAAAAA", occ: [60489, 53, 18] },
      },
      {
        id: "taken-409", title: "409, and the Hold isn't counted", nodes: ["inventory", "gateway", "rgw", "browser"],
        arrows: [["inventory", "gateway", "409"], ["gateway", "rgw", "give the count back"], ["gateway", "browser", "409 seats-unavailable"]],
        msg: `← 409 { "type": "/problems/seats-unavailable", "conflictingSeatIds": ["214-R07-13"] }
gateway: not a 201 → Holds used back to 0 (a lost race doesn't cost one of the 3 Holds)`,
        text: "The browser removes the taken Seat from \"Your seats\" and says which one was taken. The Fan still has 3 Holds and the same choosing time.",
        tickets: ["TKT-204", "TKT-702"], doc: "ARCHITECTURE §11",
        set: { admission: { phase: "ADMITTED", left: "6:00", holds: 0, note: "lost a race: no Hold used" } },
      },
    ],
  },
  {
    id: "expired", title: "The Hold runs out", after: 14, back: { label: "Choose again (step 10)", to: 10 },
    steps: [
      {
        id: "exp-lazy", title: "8 minutes pass without paying", nodes: ["redis-inv"], arrows: [],
        msg: `12:12  holds:expiring score of 7f3a ≤ now
letters 147 and 148 are still "H", but every script treats them as "A":
  hold_seats reads ZSCORE holds:expiring 7f3a → expired → the Seat counts as free`,
        text: "**Lazy expiry**: the expiry time *is* the truth. Even if no background job ran, another Fan can already hold these Seats. Correctness doesn't wait for a cleaner.",
        tickets: ["TKT-203"], doc: "DESIGN §3",
      },
      {
        id: "exp-sweep", title: "The sweeper cleans up", nodes: ["inventory", "redis-inv", "kafka", "gateway", "browser"],
        arrows: [["inventory", "redis-inv", "release_hold"], ["inventory", "kafka", "hold.expired"], ["gateway", "browser", "SSE: state A"]],
        msg: `every second, on every pod: ZRANGEBYSCORE holds:expiring -inf now
  release_hold 7f3a → {1} on one pod (it publishes), {0} on the others (they do nothing)
  SETRANGE 147 "A", 148 "A"; occupancy +2 available −2 held
event: seat-delta  data: { "state": "A", "seatIds": ["214-R07-12","214-R07-13"] }`,
        text: "Within about a second the Seats turn green again on every map. Several pods may sweep at once: the script lets one win, so no lock is needed.",
        tickets: ["TKT-205", "TKT-305"], doc: "DESIGN §3",
        set: { row7: "AAAAAAAASSAAAAAAAHHAAAAA", occ: [60490, 52, 18], hold: null },
      },
      {
        id: "exp-clock", title: "The choosing clock continues", nodes: ["gateway", "rgw", "browser"],
        arrows: [["gateway", "browser", "admissionExpiresAt 12:18"]],
        msg: `the Hold ran out: the end time (12:18) is already right, nothing to change
choosing time left: 6:00, running again · Holds used: 1 of 3
an Order still PENDING for this Hold would now read as FAILED`,
        text: "The Fan keeps the 6 minutes they hadn't used and can try again, up to 3 Holds. After the third, they go back to the queue.",
        tickets: ["TKT-702", "TKT-502"], doc: "ADR-0009",
        set: { admission: { phase: "ADMITTED", left: "6:00 ▶", holds: 1, note: "1 of 3 Holds used" } },
      },
    ],
  },
  {
    id: "declined", title: "The card is declined", after: 16, back: { label: "Continue: the Seats are sold (step 18)", to: 18 },
    steps: [
      {
        id: "dec-no", title: "The PSP says no", nodes: ["ticketing", "psp", "identity"],
        arrows: [["ticketing", "psp", "authorize"], ["psp", "ticketing", "DECLINED"], ["ticketing", "identity", "release 2 Seats"]],
        msg: `PSP authorize 351.00  ← DECLINED
INSERT INTO payment_attempts (order_id, status) VALUES (o55, 'DECLINED')
compensation: POST identity /purchase-limits/release { "orderId": "o55" }
Order o55 stays PENDING: the Hold still lives until 12:12`,
        text: "Each saga step has an **undo**. The limit is given back; the Seats stay held, so the Fan can try another card.",
        tickets: ["TKT-505", "TKT-504", "TKT-1003"], doc: "DESIGN §4",
        set: { limit: 0, order: { id: "o55", status: "PENDING", step: "3 of 5", payment: "declined" } },
      },
      {
        id: "dec-retry", title: "Another card, same Hold", nodes: ["browser", "gateway", "ticketing", "psp"],
        arrows: [["browser", "gateway", "POST /orders/o55/payment-attempts"], ["gateway", "ticketing", ""], ["ticketing", "psp", "authorize"], ["psp", "ticketing", "AUTHORIZED"]],
        msg: `POST /orders/o55/payment-attempts   { "method": "APPLE_PAY" }
reserve limit again → authorize ← AUTHORIZED
a declined card does not use one of the 3 Holds`,
        text: "One Order can have several **Payment Attempts**; at most one succeeds. The saga continues at step 4.",
        tickets: ["TKT-504", "TKT-505"], doc: "DESIGN §4",
        set: { limit: 2, order: { id: "o55", status: "PENDING", step: "3 of 5", payment: "authorized (2nd try)" } },
      },
    ],
  },
];

// ── Visuals ────────────────────────────────────────────────────────────────
export const seatStates = {
  states: [["A", "available"], ["H", "held"], ["S", "sold"]],
  moves: [
    ["A", "H", "hold_seats", "a Fan holds it (Lua, all or nothing)", "TKT-202"],
    ["H", "A", "release_hold", "released, or the Hold ran out (lazy expiry + sweeper)", "TKT-203, TKT-205"],
    ["H", "S", "confirm_sold", "saga step 4: the Seat is sold, a Seat Claim is written", "TKT-405"],
    ["S", "A", "unconfirm", "saga undo: the sale is cancelled, the claim becomes CANCELLED", "TKT-501"],
  ],
  never: "A → S directly, and S → H: a Seat is always held before it is sold, and a sold Seat is never held.",
};

// ADR-0009's example, in minutes after admission.
export const timeline = {
  segments: [
    [0, 4, "choose", "choosing"], [4, 6, "hold", "Hold 1, released"], [6, 8, "choose", "choosing"],
    [8, 16, "hold", "Hold 2, ran out"], [16, 19, "choose", "choosing"], [19, 27, "hold", "Hold 3, ran out"],
  ],
  left: [[0, "10:00"], [4, "6:00 ⏸"], [6, "6:00 ▶"], [8, "4:00 ⏸"], [16, "4:00 ▶"], [19, "1:00 ⏸"], [27, "out"]],
  start: "12:00",
  note: "Choosing time pauses during a Hold; each Hold gets a fresh 8 minutes. After the third Hold, or when the choosing time is used up, the Fan goes back to the queue. Longest stay: 10 + 3 × 8 = 34 minutes. A confirmed Order frees the place at once.",
};

export const dataHomes = [
  { owner: "inventory · Redis (the arbiter)", rows: [
    ["match:{m}:states:<block>", "one A/H/S per Seat of a Block", "TKT-106"],
    ["match:{m}:seat-holds", "which Hold owns each H", "TKT-202"],
    ["match:{m}:hold:<id>", "the Hold, with an 8-minute TTL", "TKT-202"],
    ["match:{m}:holds:expiring", "the clock of record: Hold → expiry", "TKT-202"],
    ["match:{m}:occupancy", "available / held / sold, per Match and per Block", "TKT-106"],
    ["match:{m}:fan:<id>:holds", "the four-Seat cap across live Holds", "TKT-202"],
    ["match:{m}:quote:<id>", "the fixed price of a Hold", "TKT-304"],
  ] },
  { owner: "inventory · Postgres", rows: [
    ["seat_maps", "one row per Match: the \"already done\" mark", "TKT-103"],
    ["blocks", "120 per Match, with row_seats", "TKT-103"],
    ["seat_claims", "one row per real sale; uniq_sold_seat is the backstop", "TKT-103"],
    ["match_tier_prices", "Price Overrides", "TKT-703"],
  ] },
  { owner: "ticketing · Postgres", rows: [
    ["orders", "one per Hold (UNIQUE hold_id), with hold_expires_at", "TKT-502"],
    ["payment_attempts", "several per Order, one CAPTURED at most", "TKT-504"],
    ["idempotency_keys", "same key → same answer", "TKT-503"],
    ["saga_instances", "where each saga is, so a crash resumes", "TKT-505"],
    ["tickets · scan_ledger", "the right to enter, and who entered", "TKT-602, TKT-1102"],
    ["outbox · processed_messages", "events written with the change; consumer dedupe", "TKT-601"],
  ] },
  { owner: "gateway · Redis", rows: [
    ["waitroom:{m}:registrants · queue", "who joined; the Draw's order", "TKT-701"],
    ["waitroom:{m}:serving", "\"now serving up to N\"", "TKT-701"],
    ["waitroom:{m}:admitted", "Fan → end time; at most 10,000 live", "TKT-702"],
    ["waitroom:{m}:holds-used · hold-ends", "3 Holds per admission; what a release gives back", "TKT-702"],
  ] },
  { owner: "identity and catalog · Postgres", rows: [
    ["users · verified_identities · devices", "who is who, one phone one identity", "TKT-604, TKT-1002"],
    ["purchase_limits", "seats_reserved ≤ 4 per phone per Match", "TKT-1003"],
    ["competitions · teams · matches", "the fixtures", "TKT-401"],
  ] },
  { owner: "Kafka topics", rows: [
    ["match.scheduled", "catalog → inventory: generate + Warmup (Outbox)", "TKT-403"],
    ["seat.held · seat.released · hold.expired", "inventory → gateway SSE (best-effort)", "TKT-305"],
    ["seat.sold", "inventory → gateway SSE (Outbox)", "TKT-405"],
    ["order.confirmed", "ticketing → Tickets (Outbox)", "TKT-601"],
  ] },
];
