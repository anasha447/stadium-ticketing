// System tab: architecture, the purchase simulation, and visuals. Inlined into index.html by
// build.mjs, after the main script, so DATA, $, $$, store, setHash and route already exist.
(() => {
const SYS = DATA.system;
if (!SYS) return;
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const fmt = (s) => esc(s).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
const NODES = Object.fromEntries(SYS.nodes.map((n) => [n.id, n]));
const info = (id) => SYS.ticketInfo[id] || { title: "", status: "planned" };
const pill = (id) => `<a class="tk ${info(id).status}" href="#sprints/${id}" title="${esc(info(id).title)} · ${info(id).status}">${id}</a>`;

// ── the architecture drawing ───────────────────────────────────────────────
const center = (n) => [n.x + n.w / 2, n.y + n.h / 2];
function edgePoint(n, cx, cy, dx, dy) {
  const t = Math.min(dx ? n.w / 2 / Math.abs(dx) : Infinity, dy ? n.h / 2 / Math.abs(dy) : Infinity);
  return [cx + dx * t, cy + dy * t];
}
function segment(a, b) {
  let [ax, ay] = center(a), [bx, by] = center(b);
  // Kafka is one long bar: meet it straight below or above the other box.
  if (b.id === "kafka") bx = Math.max(b.x + 20, Math.min(b.x + b.w - 20, ax));
  if (a.id === "kafka") ax = Math.max(a.x + 20, Math.min(a.x + a.w - 20, bx));
  const len = Math.hypot(bx - ax, by - ay) || 1, dx = (bx - ax) / len, dy = (by - ay) / len;
  return [edgePoint(a, ax, ay, dx, dy), edgePoint(b, bx, by, -dx, -dy), dx, dy];
}
function archSvg({ lit = null, arrows = [], pick = null, progress = null, clickable = false } = {}) {
  const pairs = new Set(arrows.map(([f, t]) => f + ">" + t));
  let wires = "", flows = "", nums = "", boxes = "";
  // faint wires: the normal routes between the boxes
  [["browser", "gateway"], ["admin", "gateway"], ["gateway", "rgw"], ["gateway", "identity"], ["gateway", "catalog"], ["gateway", "inventory"], ["gateway", "ticketing"],
   ["feed", "catalog"], ["steward", "ticketing"], ["identity", "pg-identity"], ["catalog", "pg-catalog"], ["inventory", "pg-inventory"], ["inventory", "redis-inv"],
   ["ticketing", "pg-ticketing"], ["ticketing", "psp"], ["catalog", "kafka"], ["inventory", "kafka"], ["ticketing", "kafka"], ["gateway", "kafka"]]
    .forEach(([f, t]) => { const [[x1, y1], [x2, y2]] = segment(NODES[f], NODES[t]); wires += `<line class="wire" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`; });
  arrows.forEach(([f, t], i) => {
    let [[x1, y1], [x2, y2], dx, dy] = segment(NODES[f], NODES[t]);
    if (pairs.has(t + ">" + f)) { const ox = -dy * 6, oy = dx * 6; x1 += ox; y1 += oy; x2 += ox; y2 += oy; }
    const d = `animation-delay:${(i * 0.3).toFixed(1)}s, ${(i * 0.3).toFixed(1)}s`;
    flows += `<line class="flow" style="${d}" x1="${x1}" y1="${y1}" x2="${x2 - dx * 3}" y2="${y2 - dy * 3}" marker-end="url(#sys-head)"/>`;
    const mx = x1 + (x2 - x1) * 0.42, my = y1 + (y2 - y1) * 0.42;
    nums += `<g class="flow-num" style="animation-delay:${(i * 0.3).toFixed(1)}s"><circle cx="${mx}" cy="${my}" r="10"/><text x="${mx}" y="${my + 4}" text-anchor="middle">${i + 1}</text></g>`;
  });
  SYS.nodes.forEach((n) => {
    const cls = ["node", n.kind, lit && !lit.has(n.id) ? "dim" : "", lit && lit.has(n.id) ? "lit" : "", pick === n.id ? "pick" : ""].join(" ");
    const big = n.h >= 60;
    let bar = "";
    if (progress && progress[n.id]) {
      const p = progress[n.id];
      bar = `<rect class="prog-bg" x="${n.x + 10}" y="${n.y + n.h - 12}" width="${n.w - 20}" height="6" rx="3"/><rect class="prog" x="${n.x + 10}" y="${n.y + n.h - 12}" width="${(n.w - 20) * p}" height="6" rx="3"/>`;
    }
    boxes += `<g class="${cls}" data-node="${n.id}"><rect x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="10"/>` +
      `<text x="${n.x + n.w / 2}" y="${n.y + (big ? 28 : 24)}" text-anchor="middle">${esc(n.label)}</text>` +
      `<text class="sub" x="${n.x + n.w / 2}" y="${n.y + (big ? 46 : 41)}" text-anchor="middle">${esc(n.sub)}</text>${bar}</g>`;
  });
  return `<svg class="arch${clickable ? " clickable" : ""}" viewBox="0 0 1000 565" role="img" aria-label="The five services and their stores">
<defs><marker id="sys-head" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="var(--accent)"/></marker></defs>
${wires}${boxes}${flows}${nums}</svg>`;
}

// ── page: Architecture ─────────────────────────────────────────────────────
let archPick = null;
function renderArchitecture() {
  const o = archPick && SYS.owners[archPick];
  $("#sys-architecture").innerHTML = `
<div class="sys-card"><h2>The system on one page</h2>
<p class="sys-lead">60,560 Seats ÷ 4 at most = at least 15,140 buyers per Match. The crowd is a <strong>queueing and read</strong> problem, not a database problem: queue at the edge, decide Seats atomically in Redis, and let Postgres store the layout and see only the real sales.</p>
<div class="sys-stats">${SYS.numbers.map(([b, s]) => `<div><b>${b}</b><span>${esc(s)}</span></div>`).join("")}</div></div>
<div class="sys-card">${archSvg({ pick: archPick, clickable: true })}
<div class="sys-pick">${o ? `<p class="k">${esc(NODES[archPick].label)} · ${esc(NODES[archPick].sub)}</p><p><strong>Owns:</strong> ${fmt(o.owns)}</p><p><strong>Why like this:</strong> ${fmt(o.why)}</p><p>${o.tickets.map(pill).join("")}</p>`
    : `<p class="sys-lead">Click a box to see what it owns and why. Solid boxes are our services; dashed ones are people and outside systems. Then press <a href="#system/sim/1">Simulation</a> to follow one purchase through it.</p>`}</div></div>
<div class="sys-card"><h2>Six rules that shape it</h2><div class="table"><table><thead><tr><th>Rule</th><th>What it means</th><th>Where</th></tr></thead><tbody>
${SYS.rules.map(([r, m, w]) => `<tr><td><strong>${esc(r)}</strong></td><td>${fmt(m)}</td><td>${esc(w)}</td></tr>`).join("")}</tbody></table></div></div>`;
  $$("#sys-architecture .node").forEach((g) => g.addEventListener("click", () => { archPick = g.dataset.node; renderArchitecture(); }));
}

// ── page: Simulation ───────────────────────────────────────────────────────
const BR = Object.fromEntries(SYS.branches.map((b) => [b.id, b]));
function path(branch) { return branch ? [...SYS.steps.slice(0, BR[branch].after), ...BR[branch].steps] : SYS.steps; }
function stateAt(branch, n) {   // n is 1-based in the path
  const s = structuredClone(SYS.initialState);
  path(branch).slice(0, n).forEach((st) => Object.assign(s, structuredClone(st.set || {})));
  return s;
}
const panel = (key, title, body, prev, now, note = "") =>
  `<div class="sys-panel${prev && JSON.stringify(prev[key]) !== JSON.stringify(now[key]) ? " changed" : ""}"><h4>${title}${note ? `<small>${note}</small>` : ""}</h4>${body}</div>`;
function statePanels(s, prev) {
  const a = s.admission;
  const row = s.row7 ? `<div class="row7">${[...s.row7].map((c, i) => `<i class="${c}${s.mine && (i === 11 || i === 12) ? " mine" : ""}" title="214-R07-${String(i + 1).padStart(2, "0")} · offset ${136 + i} · ${c}">${c}</i>`).join("")}</div>
<div class="row7-scale"><span>R07-01 · offset 136</span><span>${s.mine ? "outlined: 12 and 13 = 147, 148" : ""}</span><span>R07-24 · 159</span></div>` : `<p class="none">No key yet: Warmup hasn't run.</p>`;
  const occ = s.occ ? `<div class="occ"><div><b>${s.occ[0].toLocaleString("en")}</b><span>available</span></div><div><b>${s.occ[1]}</b><span>held</span></div><div><b>${s.occ[2]}</b><span>sold</span></div></div>` : `<p class="none">—</p>`;
  const o = s.order;
  return `<div class="sys-panels">
${panel("admission", "Admission · gateway Redis", `<div class="sys-kv"><span>phase</span><span><strong>${esc(a.phase)}</strong></span><span>choosing time</span><span class="big">${esc(a.left)}</span><span>Holds used</span><span>${a.holds} of 3</span><span></span><span class="sys-key">${esc(a.note)}</span></div>`, prev, s)}
${panel("row7", "Block 214 · Row 7 in Redis", row, prev, s, "match:{1}:states:214")}
${panel("occ", "Occupancy · Match 1", occ, prev, s)}
${panel("hold", "Hold", s.hold ? `<div class="sys-kv"><span>holdId</span><span>${esc(s.hold.id)}</span><span>pay until</span><span>${esc(s.hold.until)}</span>${s.hold.total ? `<span>Quote</span><span>${esc(s.hold.total)} EUR</span>` : ""}</div>` : `<p class="none">none</p>`, prev, s)}
${panel("order", "Order · ticketing Postgres", o ? `<div class="sys-kv"><span>order</span><span>${esc(o.id)}</span><span>status</span><span><strong>${esc(o.status)}</strong></span><span>saga step</span><span>${esc(o.step)}</span>${o.payment ? `<span>payment</span><span>${esc(o.payment)}</span>` : ""}<span>Purchase Limit</span><span>${s.limit} of 4 reserved</span></div>` : `<p class="none">none</p>`, prev, s)}
${panel("claims", "seat_claims · inventory Postgres", s.claims.length ? `<table class="sys-mini"><tr><th>seat_id</th><th>status</th><th>order</th></tr>${s.claims.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</table>` : `<p class="none">no rows for this Fan (Postgres sees only real sales)</p>`, prev, s)}
${panel("tickets", "Tickets", s.tickets.length ? s.tickets.map((t) => `<span class="ev">🎟 ${esc(t)}</span>`).join("") : `<p class="none">none yet</p>`, prev, s)}
${panel("events", "Events this Fan caused", s.events.length ? s.events.map((e) => `<span class="ev">${esc(e)}</span>`).join("") : `<p class="none">none yet</p>`, prev, s)}
</div>`;
}
let simAt = { branch: null, n: 1 };
function renderSim() {
  const { branch, n } = simAt, steps = path(branch), st = steps[n - 1];
  const s = stateAt(branch, n), prev = n > 1 ? stateAt(branch, n - 1) : null;
  const b = branch && BR[branch], inBranch = b && n > b.after;
  const whatIf = !branch ? SYS.branches.filter((x) => x.after === n) : [];
  const hash = (bb, nn) => "#system/sim/" + (bb ? `${bb}.${nn}` : nn);
  $("#sys-sim").innerHTML = `
<div class="sim-top"><span class="lbl">Scenario</span><button class="chip${!branch ? " on" : ""}" data-go="${hash(null, Math.min(n, SYS.steps.length))}">Main path: a Fan buys 2 Seats</button>
${SYS.branches.map((x) => `<button class="chip${branch === x.id ? " on" : ""}" data-go="${hash(x.id, x.after + 1)}">What if: ${esc(x.title)}</button>`).join("")}</div>
<div class="sim-dots">${steps.map((x, i) => `<button class="${i + 1 === n ? "now" : i + 1 < n ? "past" : ""}" data-go="${hash(branch, i + 1)}" title="${esc(x.title)}">${b && i >= b.after ? "w" + (i - b.after + 1) : i + 1}</button>`).join("")}</div>
<div class="sim-grid"><div>
<div class="sys-card">${archSvg({ lit: new Set(st.nodes), arrows: st.arrows })}</div>
<div class="sys-card sim-step"><p class="eyebrow">${inBranch ? `What if: ${esc(b.title)} · ` : ""}Step ${n} of ${steps.length}</p><h2>${esc(st.title)}</h2>
<p>${fmt(st.text)}</p>
${st.arrows.length ? `<ol class="sim-msgs">${st.arrows.map(([f, t, l], i) => `<li><span class="n">${i + 1}</span><span><strong>${esc(NODES[f].label)}</strong> → <strong>${esc(NODES[t].label)}</strong>${l ? ": " + fmt(l) : ""}</span></li>`).join("")}</ol>` : ""}
<div class="code"><span class="lang">the real message</span><pre><code>${esc(st.msg)}</code></pre></div>
<div class="sim-meta">Built in ${st.tickets.map(pill).join("")} · from ${esc(st.doc)}</div>
<div class="sim-nav"><button class="btn ghost" data-go="${n > 1 ? hash(branch, n - 1) : ""}"${n > 1 ? "" : " disabled"}>← Back</button>
${n < steps.length ? `<button class="btn" data-go="${hash(branch, n + 1)}">Next →</button>` : inBranch ? `<button class="btn" data-go="${hash(null, b.back.to)}">${esc(b.back.label)} →</button>` : `<span class="sim-key">The end of the main path. Try a "what if" above.</span>`}
<span class="sim-key">or use ← → on the keyboard</span></div>
${whatIf.length ? `<div class="sim-whatif">At this point things can go differently: ${whatIf.map((x) => `<button class="chip" data-go="${hash(x.id, x.after + 1)}">What if: ${esc(x.title)}</button>`).join("")}</div>` : ""}
</div></div>
<div>${statePanels(s, prev)}</div></div>`;
}

// ── page: Visuals ──────────────────────────────────────────────────────────
const LEVELS = [{ level: "LOWER", p: 1, rows: 24, f: 18, b: 24 }, { level: "CLUB", p: 2, rows: 12, f: 22, b: 25 }, { level: "UPPER", p: 3, rows: 28, f: 22, b: 30 }];
const SIDES = [["WEST", 12], ["NORTH", 8], ["EAST", 12], ["SOUTH", 8]];
const PRICE = { CLUB_PREMIUM: "650.00", VIP_1: "320.00", VIP_2: "180.00", STANDARD: "90.00" };
const TIER_NAME = { CLUB_PREMIUM: "Club Premium", VIP_1: "VIP 1", VIP_2: "VIP 2", STANDARD: "Standard" };
function sideOf(pos) { let start = 0; for (const [side, len] of SIDES) { if (pos < start + len) return { side, index: pos - start, len }; start += len; } }
function tierOf(level, pos) {
  const { side, index, len } = sideOf(pos), corner = index < 2 || index >= len - 2;
  if (side === "NORTH" || side === "SOUTH") return level === "CLUB" ? "VIP_2" : "STANDARD";
  return level === "CLUB" ? (corner ? "VIP_1" : "CLUB_PREMIUM") : level === "LOWER" ? (corner ? "VIP_2" : "VIP_1") : "VIP_2";
}
const BLOCKS = LEVELS.flatMap((L, k) => Array.from({ length: 40 }, (_, pos) => ({
  id: `${L.p}${String(pos + 1).padStart(2, "0")}`, level: L.level, ring: k, pos, ...sideOf(pos), tier: tierOf(L.level, pos),
  rowSeats: Array.from({ length: L.rows }, (_, r) => Math.round(L.f + (L.b - L.f) * r / (L.rows - 1))),
})));
const seatsOf = (b) => b.rowSeats.reduce((a, x) => a + x, 0);
let blockPick = "214";
function stadiumSvg() {
  const cx = 240, cy = 280, a0 = 78, b0 = 118, t = 30, gap = 6;
  let out = `<rect class="pitch" x="${cx - a0}" y="${cy - b0}" width="${2 * a0}" height="${2 * b0}" rx="4"/>
<line x1="${cx - a0}" y1="${cy}" x2="${cx + a0}" y2="${cy}" stroke="var(--surface)" stroke-width="1.5"/><circle cx="${cx}" cy="${cy}" r="22" fill="none" stroke="var(--surface)" stroke-width="1.5"/>`;
  for (const b of BLOCKS) {
    const aIn = a0 + 14 + b.ring * (t + gap), bIn = b0 + 14 + b.ring * (t + gap);
    let x, y, w, h;
    if (b.side === "WEST") { h = 2 * bIn / 12; w = t; x = cx - aIn - t; y = cy + bIn - (b.index + 1) * h; }
    else if (b.side === "NORTH") { w = 2 * aIn / 8; h = t; x = cx - aIn + b.index * w; y = cy - bIn - t; }
    else if (b.side === "EAST") { h = 2 * bIn / 12; w = t; x = cx + aIn; y = cy - bIn + b.index * h; }
    else { w = 2 * aIn / 8; h = t; x = cx + aIn - (b.index + 1) * w; y = cy + bIn; }
    out += `<rect class="blk ${b.tier}${b.id === blockPick ? " sel" : ""}" data-block="${b.id}" x="${x + 0.8}" y="${y + 0.8}" width="${w - 1.6}" height="${h - 1.6}" rx="3"><title>Block ${b.id} · ${b.level} · ${b.side} · ${TIER_NAME[b.tier]}</title></rect>
<text x="${x + w / 2}" y="${y + h / 2 + 3}" text-anchor="middle">${b.id}</text>`;
  }
  out += `<text class="lbl" x="${cx}" y="16" text-anchor="middle">NORTH · behind the goal</text><text class="lbl" x="${cx}" y="556" text-anchor="middle">SOUTH · behind the goal</text>
<text class="lbl" x="14" y="${cy}" transform="rotate(-90 14 ${cy})" text-anchor="middle">WEST · touchline</text><text class="lbl" x="468" y="${cy}" transform="rotate(90 468 ${cy})" text-anchor="middle">EAST · touchline</text>`;
  return `<svg class="stadium" viewBox="0 0 480 565" role="img" aria-label="120 Blocks round the pitch, coloured by Tier">${out}</svg>`;
}
function blockDetail() {
  const b = BLOCKS.find((x) => x.id === blockPick);
  return `<h3>Block ${b.id}</h3>
<div class="sys-kv"><span>Level</span><span>${b.level} (first digit ${b.id[0]})</span><span>position</span><span>${b.pos} → number ${b.id.slice(1)}</span><span>Side</span><span>${b.side}, ${b.index + 1} of ${b.len}</span><span>Tier</span><span>${TIER_NAME[b.tier]} · ${PRICE[b.tier]} EUR</span><span>Rows</span><span>${b.rowSeats.length}, front ${b.rowSeats[0]} → back ${b.rowSeats.at(-1)}</span><span>Seats</span><span><strong>${seatsOf(b)}</strong> = ${seatsOf(b)} letters in Redis</span></div>
<div class="calc"><label>Row <input id="calc-row" type="number" min="1" value="${b.id === "214" ? 7 : 1}"></label><label>Seat <input id="calc-seat" type="number" min="1" value="${b.id === "214" ? 12 : 1}"></label></div>
<div class="calc-out" id="calc-out"></div>
<div class="rows" id="rows">${b.rowSeats.map((s, i) => `<div data-r="${i + 1}"><span style="width:2.2em">R${String(i + 1).padStart(2, "0")}</span><span class="bar" style="width:${s * 5}px"></span><span>${s}</span></div>`).join("")}</div>`;
}
function calc() {
  const b = BLOCKS.find((x) => x.id === blockPick), r = +$("#calc-row").value, s = +$("#calc-seat").value;
  const id = `${b.id}-R${String(r).padStart(2, "0")}-${String(s).padStart(2, "0")}`;
  let txt;
  if (!(r >= 1 && r <= b.rowSeats.length)) txt = `contains("${id}") → false\nBlock ${b.id} has ${b.rowSeats.length} Rows.`;
  else if (!(s >= 1 && s <= b.rowSeats[r - 1])) txt = `contains("${id}") → false\nRow ${r} has ${b.rowSeats[r - 1]} Seats.`;
  else {
    const front = b.rowSeats.slice(0, r - 1), sum = front.reduce((a, x) => a + x, 0);
    txt = `contains("${id}") → true\noffsetOf("${id}")\n  = Seats in the Rows in front + (Seat − 1)\n  = ${front.length ? front.join(" + ") : "0"}${front.length > 1 ? " = " + sum : ""} + ${s - 1}\n  = ${sum + s - 1}   → letter ${sum + s - 1} of match:{1}:states:${b.id}`;
  }
  $("#calc-out").textContent = txt;
  $$("#rows div").forEach((d) => d.classList.toggle("hit", +d.dataset.r === r));
}
function machineSvg() {
  const P = { A: 110, H: 340, S: 570 }, y = 110;
  const arc = (x1, x2, up, k = 55) => `M${x1},${y + (up ? -20 : 20)} Q${(x1 + x2) / 2},${y + (up ? -k : k)} ${x2},${y + (up ? -20 : 20)}`;
  const m = SYS.seatStates.moves;
  return `<svg class="machine" viewBox="0 0 680 250" role="img" aria-label="Seat states and their transitions">
<defs><marker id="m-head" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path class="arrowhead" d="M0,0 L10,5 L0,10 z"/></marker></defs>
<path d="${arc(P.A + 34, P.H - 34, true, 70)}" marker-end="url(#m-head)"/><text x="${(P.A + P.H) / 2}" y="34" text-anchor="middle">${m[0][2]}</text>
<path d="${arc(P.H - 34, P.A + 34, false, 70)}" marker-end="url(#m-head)"/><text x="${(P.A + P.H) / 2}" y="196" text-anchor="middle">${m[1][2]} / expiry</text>
<path d="${arc(P.H + 34, P.S - 34, true, 70)}" marker-end="url(#m-head)"/><text x="${(P.H + P.S) / 2}" y="34" text-anchor="middle">${m[2][2]}</text>
<path d="M${P.S - 10},${y + 37} Q${P.H},${y + 175} ${P.A + 10},${y + 37}" marker-end="url(#m-head)"/><text x="${P.H}" y="242" text-anchor="middle">${m[3][2]} (saga undo)</text>
${SYS.seatStates.states.map(([c, l]) => `<circle class="${c}" cx="${P[c]}" cy="${y}" r="36"/><text class="big" x="${P[c]}" y="${y + 9}" text-anchor="middle">${c}</text><text x="${P[c]}" y="${y + 56}" text-anchor="middle">${l}</text>`).join("")}
</svg>`;
}
function timelineSvg() {
  const T = SYS.timeline, px = 24, x0 = 30, y0 = 46;
  const clock = (m) => `12:${String(m).padStart(2, "0")}`;
  let out = "";
  T.segments.forEach(([a, b, k, l]) => {
    out += `<rect class="${k}" x="${x0 + a * px}" y="${y0}" width="${(b - a) * px - 2}" height="26" rx="4"/>`;
    if (k === "hold") out += `<text x="${x0 + ((a + b) / 2) * px}" y="${y0 + 46}" text-anchor="middle">${esc(l)}</text>`;
  });
  T.left.forEach(([m, l]) => { out += `<text class="muted" x="${x0 + m * px}" y="${y0 - 8}" text-anchor="middle">${esc(l)}</text>`; });
  for (let m = 0; m <= 28; m += 4) out += `<line x1="${x0 + m * px}" y1="${y0 + 56}" x2="${x0 + m * px}" y2="${y0 + 62}"/><text class="muted" x="${x0 + m * px}" y="${y0 + 76}" text-anchor="middle">${clock(m)}</text>`;
  return `<svg class="timeline" viewBox="0 0 740 130" role="img" aria-label="One admission with three Holds">
<text class="muted" x="${x0}" y="14">choosing time left ↓</text>${out}</svg>`;
}
function progressMap() {
  const area = {};
  for (const [a, ids] of Object.entries(SYS.ticketArea)) {
    const ts = ids.map((id) => ({ id, ...info(id) })), total = ts.reduce((s, t) => s + t.pts, 0);
    const done = ts.filter((t) => t.status === "done").reduce((s, t) => s + t.pts, 0);
    area[a] = { ts, total, done, next: ts.find((t) => t.status !== "done") };
  }
  return area;
}
function renderVisuals() {
  const area = progressMap(), prog = Object.fromEntries(Object.entries(area).map(([a, v]) => [a, v.total ? v.done / v.total : 0]));
  const all = Object.values(SYS.ticketInfo), allPts = all.reduce((s, t) => s + t.pts, 0), donePts = all.filter((t) => t.status === "done").reduce((s, t) => s + t.pts, 0);
  $("#sys-visuals").innerHTML = `
<div class="vis-toc">${[["stadium", "The stadium"], ["states", "Seat States"], ["clock", "The admission clock"], ["data", "Where data lives"], ["progress", "What's built"]].map(([id, l]) => `<a class="chip" href="#system/visuals/${id}">${l}</a>`).join("")}</div>
<div class="sys-card" id="vis-stadium"><h2>The stadium: 120 Blocks, 60,560 Seats</h2>
<p class="sys-lead">Three rings: Lower (1xx) inside, Club (2xx), Upper (3xx) outside. Positions go clockwise from the south-west corner: 12 along the west, 8 behind the north goal, 12 along the east, 8 behind the south goal. Click a Block, then try the <code>offsetOf</code> calculator.</p>
<div class="legend">${Object.keys(TIER_NAME).map((t) => `<span><i style="background:var(--t-${t === "CLUB_PREMIUM" ? "premium" : t === "VIP_1" ? "vip1" : t === "VIP_2" ? "vip2" : "standard"})"></i>${TIER_NAME[t]} · ${PRICE[t]}</span>`).join("")}</div>
<div class="stadium-wrap"><div id="stadium">${stadiumSvg()}</div><div id="block-detail">${blockDetail()}</div></div></div>
<div class="sys-card" id="vis-states"><h2>A Seat's life: A, H, S</h2>
<p class="sys-lead">One letter per Seat in Redis. Only these four moves exist, each made by one atomic script.</p>${machineSvg()}
<div class="table"><table><thead><tr><th>Move</th><th>Script</th><th>When</th><th>Built in</th></tr></thead><tbody>${SYS.seatStates.moves.map(([f, t, s, w, k]) => `<tr><td><code>${f} → ${t}</code></td><td><code>${s}</code></td><td>${esc(w)}</td><td>${k.split(", ").map(pill).join("")}</td></tr>`).join("")}</tbody></table></div>
<p class="sys-key">Never: ${esc(SYS.seatStates.never)}</p></div>
<div class="sys-card" id="vis-clock"><h2>The admission clock (ADR-0009)</h2>
<p class="sys-lead">The worst case, from 12:00: three Holds, none paid. Blue is choosing, amber is a Hold.</p>${timelineSvg()}<p>${fmt(SYS.timeline.note)}</p></div>
<div class="sys-card" id="vis-data"><h2>Where data lives</h2>
<p class="sys-lead">Every Redis key, table and topic, by owner. Each service owns its data; nobody reads another service's database.</p>
${SYS.dataHomes.map((g) => `<h3>${esc(g.owner)}</h3><div class="table"><table><tbody>${g.rows.map(([k, w, t]) => `<tr><td style="width:36%"><code>${esc(k)}</code></td><td>${fmt(w)}</td><td style="width:20%">${t.split(", ").map(pill).join("")}</td></tr>`).join("")}</tbody></table></div>`).join("")}</div>
<div class="sys-card" id="vis-progress"><h2>What's built</h2>
<p class="sys-lead">${donePts} of ${allPts} points done. The green bar in each box is the share of its tickets that are done; ◐ is in progress.</p>
${archSvg({ progress: prog })}
${Object.entries(area).map(([a, v]) => `<div class="prog-row"><strong>${esc(a)}</strong><span class="track"><i style="width:${v.total ? (100 * v.done) / v.total : 0}%"></i></span><span>${v.done} / ${v.total} pts</span></div>
<div style="padding:4px 0 10px">${v.ts.map((t) => pill(t.id)).join("")} ${v.next ? `<small>next: ${esc(v.next.id)} ${esc(v.next.title)}</small>` : ""}</div>`).join("")}</div>`;
  $$("#stadium .blk").forEach((r) => r.addEventListener("click", () => { blockPick = r.dataset.block; $("#stadium").innerHTML = stadiumSvg(); bindStadium(); $("#block-detail").innerHTML = blockDetail(); bindCalc(); }));
  bindCalc();
}
function bindStadium() { $$("#stadium .blk").forEach((r) => r.addEventListener("click", () => { blockPick = r.dataset.block; $("#stadium").innerHTML = stadiumSvg(); bindStadium(); $("#block-detail").innerHTML = blockDetail(); bindCalc(); })); }
function bindCalc() { ["#calc-row", "#calc-seat"].forEach((s) => $(s).addEventListener("input", calc)); calc(); }

// ── page: How it works (how-it-works.mjs) ──────────────────────────────────
const LEVEL_BY = Object.fromEntries(LEVELS.map((L) => [L.level, L]));
const levelOptions = (sel) => LEVELS.map((L) => `<option${L.level === sel ? " selected" : ""}>${L.level}</option>`).join("");
const tryForms = {
  id: (k) => `<div class="calc"><label>Level <select id="${k}-lv">${levelOptions("CLUB")}</select></label><label>position <input id="${k}-pos" type="number" min="0" max="39" value="13"></label></div>`,
  rows: (k) => `<div class="calc"><label>Level <select id="${k}-lv">${levelOptions("CLUB")}</select></label><label>Row (R01 = 1) <input id="${k}-row" type="number" min="1" value="7"></label></div>`,
  side: (k) => `<div class="calc"><label>position <input id="${k}-pos" type="number" min="0" max="39" value="13"></label></div>`,
  tier: (k) => `<div class="calc"><label>Level <select id="${k}-lv">${levelOptions("CLUB")}</select></label><label>position <input id="${k}-pos" type="number" min="0" max="39" value="5"></label></div>`,
  offset: (k) => `<div class="calc"><label>Seat id <input id="${k}-id" type="text" value="214-R07-12" style="width:120px"></label></div>`,
};
const two = (n) => String(n).padStart(2, "0");
const tryRun = {
  id(k) {
    const L = LEVEL_BY[$(`#${k}-lv`).value], p = +$(`#${k}-pos`).value;
    if (!(p >= 0 && p <= 39)) return "position must be 0 … 39";
    return `String.format("%d%02d", ${L.p}, ${p} + 1)\n  = "${L.p}" + "${two(p + 1)}"\n  = "${L.p}${two(p + 1)}"`;
  },
  rows(k) {
    const L = LEVEL_BY[$(`#${k}-lv`).value], r = +$(`#${k}-row`).value;
    if (!(r >= 1 && r <= L.rows)) return `${L.level} has ${L.rows} Rows (R01 … R${two(L.rows)})`;
    const i = r - 1, g = L.b - L.f, exact = L.f + (g * i) / (L.rows - 1), cut = Math.trunc((g * i) / (L.rows - 1));
    return `R${two(r)} is row ${i} in the formula (counted from 0)\n  ${L.f} + (double) ${g} × ${i} / ${L.rows - 1}\n  = ${exact.toFixed(2)}  → round → ${Math.round(exact)} Seats\n\nwith int / int: ${g} × ${i} / ${L.rows - 1} = ${cut} → ${L.f + cut} Seats` +
      (L.f + cut !== Math.round(exact) ? "   ❌ one Seat lost" : "   (the same here, by luck)");
  },
  side(k) {
    const p = +$(`#${k}-pos`).value;
    if (!(p >= 0 && p <= 39)) return "position must be 0 … 39";
    let start = 0, out = `sideOf(${p})\n`;
    for (const [side, len] of SIDES) {
      if (p < start + len) return out + `  ${side.padEnd(5)}? ${p} < ${start} + ${len} ? yes → ${side}, index ${p} − ${start} = ${p - start}, length ${len}`;
      out += `  ${side.padEnd(5)}? ${p} < ${start} + ${len} ? no  → start = ${start + len}\n`;
      start += len;
    }
    return out;
  },
  tier(k) {
    const lv = $(`#${k}-lv`).value, p = +$(`#${k}-pos`).value;
    if (!(p >= 0 && p <= 39)) return "position must be 0 … 39";
    const { side, index, len } = sideOf(p), long = side === "WEST" || side === "EAST", end = index < 2 || index >= len - 2;
    const t = tierOf(lv, p);
    return `Block ${LEVEL_BY[lv].p}${two(p + 1)}: ${side}, index ${index} of ${len}\n  ${long ? (end ? "long side, one of the two at an end" : "long side, the middle") : "behind a goal"}\n  ${lv} → ${t} (${TIER_NAME[t]}, ${PRICE[t]} EUR)`;
  },
  offset(k) {
    const id = $(`#${k}-id`).value.trim(), m = /^([1-3][0-9]{2})-R([0-9]{2})-([0-9]{2})$/.exec(id);
    if (!m) return `contains("${id}") → false\n  not the one spelling: <block>-R<2 digits>-<2 digits>`;
    const b = BLOCKS.find((x) => x.id === m[1]), r = +m[2], s = +m[3];
    if (!b) return `contains("${id}") → false\n  there is no Block ${m[1]}`;
    if (r < 1 || r > b.rowSeats.length) return `contains("${id}") → false\n  Block ${b.id} has ${b.rowSeats.length} Rows`;
    if (s < 1 || s > b.rowSeats[r - 1]) return `contains("${id}") → false\n  Row ${r} has ${b.rowSeats[r - 1]} Seats (it is rowSeats[${r - 1}])`;
    const front = b.rowSeats.slice(0, r - 1), sum = front.reduce((a, x) => a + x, 0);
    return `contains("${id}") → true\noffsetOf("${id}")\n  = Seats in the Rows in front + (Seat − 1)\n  = ${front.length ? front.join(" + ") + (front.length > 1 ? " = " + sum : "") : "0"} + ${s - 1}\n  = ${sum + s - 1}   → letter ${sum + s - 1} of match:{1}:states:${b.id} (${seatsOf(b)} letters)`;
  },
};
function renderRules() {
  const R = SYS.howItWorks || [];
  $("#sys-rules").innerHTML = `
<div class="sys-card"><h2>How it works</h2>
<p class="sys-lead">Every rule of the domain on one card: in brief, a picture, a worked example with real numbers, and the usual mix-ups. Cards marked <em>next</em> are rules you build later in the ticket. Where it helps, try the rule yourself.</p>
<div class="vis-toc">${R.map((r) => `<a class="chip" href="#system/rules/${r.id}">${esc(r.title)}</a>`).join("")}</div></div>
${R.map((r) => `<div class="sys-card rule" id="rule-${r.id}">
<p class="eyebrow">${pill(r.ticket)} ${r.built === true ? `<span class="state-tag built">built</span>` : `<span class="state-tag next">next: ${esc(r.built)}</span>`} · <code>${esc(r.where)}</code></p>
<h2>${esc(r.title)}</h2>
<p class="rule-brief">${fmt(r.brief)}</p>
<p class="rule-pic">💡 ${fmt(r.picture)}</p>
<div class="code"><span class="lang">example</span><pre><code>${esc(r.example)}</code></pre></div>
${r.mixups.length ? `<ul class="rule-mix">${r.mixups.map((m) => `<li>⚠️ ${fmt(m)}</li>`).join("")}</ul>` : ""}
${r.try ? `<div class="rule-try"><strong>Try it</strong>${tryForms[r.try]("t-" + r.id)}<div class="calc-out" id="t-${r.id}-out"></div></div>` : ""}
</div>`).join("")}`;
  R.filter((r) => r.try).forEach((r) => {
    const k = "t-" + r.id, run = () => { $(`#${k}-out`).textContent = tryRun[r.try](k); };
    $$(`#rule-${r.id} input, #rule-${r.id} select`).forEach((el) => el.addEventListener("input", run));
    run();
  });
}

// ── Review › Interview (interview.mjs) ─────────────────────────────────────
const IV = SYS.interview || { kinds: {}, sets: [] };
const ivKey = (t, i) => `iv:${t}:${i}`;
function renderInterview(ticket, openIndex) {
  const sets = IV.sets;
  if (!sets.length) { $("#review-interview").innerHTML = "<p class='empty'>No questions yet.</p>"; return; }
  const set = sets.find((s) => s.ticket === ticket) || sets.find((s) => info(s.ticket).status === "in-progress") || sets[sets.length - 1];
  const known = (s) => s.questions.filter((_, i) => store.get(ivKey(s.ticket, i)) === "knew").length;
  $("#review-interview").innerHTML = `
<h2>Interview practice</h2>
<p class="empty">Likely questions about what each ticket built, written from the lessons and the official docs. They are <strong>not</strong> a list from any company. Answer out loud or on paper <strong>first</strong>, then open the model answer and mark it honestly. Your marks stay in this browser only.</p>
<div class="vis-toc">${sets.map((s) => `<a class="chip${s === set ? " on" : ""}" href="#review/interview/${s.ticket}">${s.ticket} · ${known(s)}/${s.questions.length} known</a>`).join("")}</div>
<h3>${esc(set.ticket)} — ${esc(set.title)}</h3>
${set.questions.map((q, i) => {
  const mark = store.get(ivKey(set.ticket, i)), open = i === openIndex;
  return `<div class="quiz iv" data-t="${set.ticket}" data-i="${i}">
<p class="quiz-from"><span class="kind ${q.kind}">${esc(IV.kinds[q.kind] || q.kind)}</span>${q.after ? ` · <em>after ${esc(q.after)}</em>` : ""}${mark ? ` · <span class="mark ${mark}">${mark === "knew" ? "✓ I knew it" : "↺ not yet"}</span>` : ""}</p>
<p class="quiz-q">${i + 1}. ${fmt(q.q)}</p>
<button type="button" class="btn ghost iv-show"${open ? " hidden" : ""}>Show the model answer</button>
<div class="iv-a"${open ? "" : " hidden"}><p>${fmt(q.a)}</p><p><button type="button" class="btn iv-mark" data-m="knew">I knew it</button> <button type="button" class="btn ghost iv-mark" data-m="not">Not yet</button></p></div>
</div>`;
}).join("")}`;
}
document.addEventListener("click", (e) => {
  const show = e.target.closest(".iv-show");
  if (show) { show.hidden = true; show.nextElementSibling.hidden = false; return; }
  const m = e.target.closest(".iv-mark"); if (!m) return;
  const box = m.closest(".iv");
  store.set(ivKey(box.dataset.t, box.dataset.i), m.dataset.m);
  renderInterview(box.dataset.t, +box.dataset.i);
});
window.showReview = (page = "quiz", arg) => {
  if (page !== "interview") page = "quiz";
  $$("[data-rpage]").forEach((a) => a.classList.toggle("on", a.dataset.rpage === page));
  $("#review-quiz").hidden = page !== "quiz";
  $("#review-interview").hidden = page !== "interview";
  if (page === "interview") renderInterview(arg);
  store.set("rev", "review/" + page + (arg ? "/" + arg : ""));
  window.scrollTo(0, 0);
};

// ── routing inside the tab: #system/architecture · #system/sim/7 · #system/sim/taken.12 · #system/visuals/stadium
let visualsDrawn = false;
window.showSystem = (page = "architecture", arg) => {
  if (!["architecture", "sim", "visuals", "rules"].includes(page)) page = "architecture";
  $$(".sys-nav a").forEach((a) => a.classList.toggle("on", a.dataset.page === page));
  $$(".sys-page").forEach((p) => p.hidden = p.id !== "sys-" + page);
  if (page === "architecture") renderArchitecture();
  if (page === "rules") {
    if (!$("#sys-rules").innerHTML) renderRules();
    store.set("sys", "system/rules");
    const el = arg && document.getElementById("rule-" + arg);
    if (el) { el.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
  }
  if (page === "sim") {
    const [b, num] = (arg || "1").includes(".") ? arg.split(".") : [null, arg || "1"];
    const branch = BR[b] ? b : null, max = path(branch).length;
    simAt = { branch, n: Math.min(Math.max(+num || 1, 1), max) };
    renderSim();
  }
  if (page === "visuals") {
    if (!visualsDrawn) { renderVisuals(); visualsDrawn = true; }
    const el = arg && document.getElementById("vis-" + arg);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); else window.scrollTo(0, 0);
    return;
  }
  window.scrollTo(0, 0);
  store.set("sys", "system/" + page + (arg ? "/" + arg : ""));
};
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-go]"); if (!b || !b.dataset.go || b.disabled) return;
  const h = b.dataset.go.slice(1); setHash(h); route(h);
});
document.addEventListener("keydown", (e) => {
  if ($("#sys-sim").hidden || $('[data-panel="system"]').hidden || /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
  const go = (n) => { const steps = path(simAt.branch); if (n < 1 || n > steps.length) return; const h = "system/sim/" + (simAt.branch ? `${simAt.branch}.${n}` : n); setHash(h); route(h); };
  if (e.key === "ArrowRight") go(simAt.n + 1);
  if (e.key === "ArrowLeft") go(simAt.n - 1);
});
if (location.hash.startsWith("#system") || location.hash.startsWith("#review")) route();
})();
