// "How it works": one card per rule of the domain, in the System tab of the learning site.
// A card is added when its ticket starts and marked built when the code exists. The close
// step of every ticket keeps this file true (HOW-WE-WORK, Phase 5).
//
// built: true → the code exists; a string → where it will be built ("TKT-104-1, Step 6").
// try: an interactive box the page draws: "id" | "rows" | "side" | "tier" | "offset".
// Text may use `code` and **bold**.

export const rules = [
  {
    id: "layout", title: "Store the layout, not the Seats", ticket: "TKT-103", built: true,
    where: "V1__seat_map.sql · ADR-0007",
    brief: "Postgres keeps 120 Block rows per Match. A Seat has no row of its own until it is sold.",
    picture: "A cinema manager doesn't keep a list of 300 chairs. One note, \"Row 1: 10 chairs, Row 2: 12 chairs…\", describes every chair.",
    example: `blocks:  1 │ 214 │ CLUB │ 13 │ NORTH │ VIP_2 │ {22,22,23,23,23,23,24,24,24,24,25,25}
         12 numbers describe 282 Seats

per Match:   1 seat_maps row + 120 blocks rows      (not 60,560 rows)
a sale:      1 seat_claims row                       (the only per-Seat row)`,
    mixups: ["\"No Seat rows\" doesn't mean Seats aren't checked: Java checks a Seat against `row_seats` (`contains`)."],
  },
  {
    id: "seat-id", title: "One spelling per Seat", ticket: "TKT-103", built: true,
    where: "seat_claims CHECK · DATA-MODEL §2",
    brief: "A Seat id is `<block>-R<2 digits>-<2 digits>`, like `214-R07-05`. There is exactly one way to write each Seat.",
    picture: "Two spellings of one address would let the post office deliver the same parcel twice.",
    example: `214-R07-05   ✅
214-R07-5    ❌  refused: the backstop compares TEXT, so this would be a second sale of the same Seat
215-R07-12 on Block 214 ❌  CHECK (seat_id ~ ('^' || block_id || '-R[0-9]{2}-[0-9]{2}$'))`,
    mixups: ["The database checks the **shape** and the Block. Whether Row 7 really has a Seat 12 is checked in Java."],
  },
  {
    id: "backstop", title: "The overselling backstop", ticket: "TKT-103", built: true,
    where: "uniq_sold_seat in V1__seat_map.sql · DESIGN §2",
    brief: "A partial unique index allows at most one SOLD claim per Seat of a Match. Even if Redis made a mistake, Postgres refuses the second sale.",
    picture: "A turnstile that lets one person through per ticket, whatever the ticket office says.",
    example: `CREATE UNIQUE INDEX uniq_sold_seat ON seat_claims (match_id, seat_id) WHERE status = 'SOLD';

SOLD      214-R07-12   ✅
SOLD      214-R07-12   ❌ duplicate key (23505)
CANCELLED 214-R07-12   ✅ not in the index, so a cancelled sale can be sold again`,
    mixups: ["A plain `UNIQUE` would also block selling a Seat again after a cancellation. The `WHERE` makes it partial."],
  },
  {
    id: "layout-version", title: "Layout Version", ticket: "TKT-104", built: true,
    where: "Stadium.LAYOUT_VERSION → seat_maps.layout_version",
    brief: "A label, `stadium-v1`, saved with each Seat Map: which set of Stadium rules built it.",
    picture: "The edition number printed in a book. A new edition doesn't change the copies already sold.",
    example: `match 1  │ stadium-v1 │ 60560      old rules
match 90 │ stadium-v2 │ 60558      new rules (two Seats removed for a camera)
each Match keeps its own 120 blocks rows, so both stay right`,
    mixups: ["Not Flyway's `V1` (the shape of the tables) and not the app version. Change it only when the rules give a different Seat Map."],
  },
  {
    id: "block-id", title: "The Block number", ticket: "TKT-104", built: true, try: "id",
    where: "Stadium.seatMapFor",
    brief: "The Level's first digit, then the position + 1 in two digits.",
    picture: "Hotel rooms: room 214 is on floor 2, the 14th room.",
    example: `String.format("%d%02d", firstDigit, position + 1)
LOWER (1), position 0  → "1" + "01" → "101"
CLUB  (2), position 13 → "2" + "14" → "214"
UPPER (3), position 39 → "3" + "40" → "340"`,
    mixups: ["`\"1\" + (0 + 1)` gives `\"11\"`. `%02d` keeps two digits.", "Positions count from 0, Block numbers from 1."],
  },
  {
    id: "levels", title: "Three Levels, three shapes", ticket: "TKT-104", built: true,
    where: "Stadium.LEVELS (LevelShape)",
    brief: "Every Level has 40 Blocks. Only five numbers differ between Levels, so they live in one list and the loop is written once.",
    picture: "Three floors of the same building: same number of rooms, different room sizes.",
    example: `Level   digit  Rows  front Row  back Row   Seats per Block
LOWER     1     24      18        24          504
CLUB      2     12      22        25          282
UPPER     3     28      22        30          728
3 × 40 = 120 Blocks · 40 × (504 + 282 + 728) = 60,560 Seats`,
    mixups: ["Level is **where** a Block is; Tier is **how much** its Seats cost."],
  },
  {
    id: "rows", title: "Rows that grow evenly", ticket: "TKT-104", built: true, try: "rows",
    where: "Stadium.rowSeatsOf",
    brief: "Rows grow from the front width to the back width in equal steps, then round: `round(front + (back − front) × row / (rows − 1))`.",
    picture: "A stadium is wider at the back. You know the first and the last Row; the ones between are spread evenly.",
    example: `Club: front 22, back 25, 12 Rows (row counts from 0)
row 0  → 22 + 3.0 × 0/11  = 22.00 → 22
row 6  → 22 + 3.0 × 6/11  = 23.64 → 24     ← this is R07
row 11 → 22 + 3.0 × 11/11 = 25.00 → 25`,
    mixups: ["`int / int` drops the fraction first: `3 × 6 / 11 = 1`. Cast one value to `double` before dividing, round last. Otherwise 59,400 Seats instead of 60,560.", "The formula counts Rows from 0; a Seat id counts them from 1."],
  },
  {
    id: "side", title: "Side and the index along it", ticket: "TKT-104", built: true, try: "side",
    where: "Stadium.sideOf",
    brief: "Positions go clockwise from the south-west corner: 12 west, 8 north, 12 east, 8 south. Walk the Sides and count.",
    picture: "Seats round a table: you count along one side, then turn the corner and keep counting.",
    example: `sideOf(13):  WEST?  13 < 0 + 12 ? no  → start = 12
             NORTH? 13 < 12 + 8 ? yes → NORTH, index 13 − 12 = 1, length 8
Block 214 is the 2nd Block on the north side`,
    mixups: ["The **index** along the Side (0–11) is not the **position** (0–39). The Tier rule needs the index."],
  },
  {
    id: "seat-count", title: "Counting Seats", ticket: "TKT-104", built: true,
    where: "Block.seatCount · SeatMap.seatCount",
    brief: "A Block's Seats are the sum of its Rows; the stadium's are the sum of its Blocks.",
    picture: "Count the chairs per row, add the rows, then add the rooms.",
    example: `Block 214: 22+22+23+23+23+23+24+24+24+24+25+25 = 282
stadium:   40 × 504 + 40 × 282 + 40 × 728 = 60,560`,
    mixups: [],
  },
  {
    id: "tier", title: "Tier by position", ticket: "TKT-104", built: "TKT-104-1, Step 6", try: "tier",
    where: "Stadium (Step 6)",
    brief: "The middle of a long side is the best view; behind the goals is the cheapest. The Level and the index along the Side decide the Tier.",
    picture: "In a theatre, the middle of the front is the most expensive; the sides cost less.",
    example: `Level   long side, middle   long side, 2 at each end   behind the goals
CLUB    CLUB_PREMIUM        VIP_1                      VIP_2
LOWER   VIP_1               VIP_2                      STANDARD
UPPER   VIP_2               VIP_2                      STANDARD
206 → CLUB_PREMIUM · 202 → VIP_1 · 117 → STANDARD`,
    mixups: ["\"The two at each end\" of a 12-Block side are index 0, 1, 10 and 11, not positions."],
  },
  {
    id: "price", title: "Base Price comes in from outside", ticket: "TKT-104", built: "TKT-104-1, Step 7",
    where: "Stadium.seatMapFor(matchId, basePrices)",
    brief: "The domain carries the price of each Block's Tier but doesn't read configuration: the four prices are a parameter.",
    picture: "A menu printer prints the prices it is given; it doesn't decide them.",
    example: `{CLUB_PREMIUM=650.00, VIP_1=320.00, VIP_2=180.00, STANDARD=90.00}
Block 214 is VIP_2 → basePrice 180.00`,
    mixups: ["Compare money with `compareTo`: `180.0` and `180.00` are not `equals`."],
  },
  {
    id: "immutable", title: "Nobody can change a Block", ticket: "TKT-104", built: "TKT-104-1, Step 8",
    where: "Block and SeatMap compact constructors",
    brief: "`List.copyOf` in the record's constructor: the Block keeps its own unmodifiable copy of the Rows.",
    picture: "Photocopy the form before you file it, so later scribbles on the original don't reach the file.",
    example: `rows = [22, 23]; block = new Block(…, rows); rows.set(0, 99);
without the copy → block.rowSeats() = [99, 23]   every offset of the Block moves
with the copy    → block.rowSeats() = [22, 23]`,
    mixups: ["A record's fields can't be reassigned, but a mutable List inside one can still change."],
  },
  {
    id: "contains", title: "Does this Seat exist?", ticket: "TKT-104", built: "TKT-104-1, Step 9", try: "offset",
    where: "SeatMap.contains",
    brief: "Read the name, then three questions: is there such a Block, such a Row, and is the Seat number within that Row?",
    picture: "\"Row 2, chair 5\": the note says Row 2 has 12 chairs, so yes.",
    example: `"214-R07-12" → Block 214 ✅  Row 7 of 12 ✅  Seat 12 of 24 ✅  → true
"214-R13-01" → Club has 12 Rows                            → false
"214-R07-5"  → not the one spelling (matches(), not find()) → false`,
    mixups: ["Row 7 is at index 6 of `rowSeats`."],
  },
  {
    id: "offset", title: "offsetOf: a name becomes a place", ticket: "TKT-104", built: "TKT-104-1, Step 10", try: "offset",
    where: "SeatMap.offsetOf",
    brief: "In Redis a Block is one text with a letter per Seat. The offset is the Seat's place in it: the Seats in the Rows in front, plus the Seat number minus one.",
    picture: "Walk in from the front and count the chairs you pass until you reach yours.",
    example: `214-R07-12:  Rows 1–6 = 22+22+23+23+23+23 = 136,  + (12 − 1) = 147
match:{1}:states:214 → letter 147 is this Seat
first Seat 214-R01-01 → 0 · last 214-R12-25 → 281`,
    mixups: ["Counted from 0, inside one Block, never stored.", "A Seat that doesn't exist throws: −1 would mean \"the last letter\" to Redis and Lua."],
  },
];
