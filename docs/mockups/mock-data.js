// Shared sample data and small SVG chart helpers for the three mockups.
// Today is taken as Wednesday 9 December 2026. The figures add up:
// 22 open deals worth $1,807,500, 15 won and 8 lost in the last 12 months.

const STAGES = [
  { key: "new", name: "New", prob: 10, fill: "#CDD8DB", ink: "#3E5963" },
  { key: "qualified", name: "Qualified", prob: 25, fill: "#118AB2", ink: "#0B6A8A" },
  { key: "proposal", name: "Proposal", prob: 50, fill: "#FFC145", ink: "#8A5A00" },
  { key: "negotiation", name: "Negotiation", prob: 75, fill: "#F78C6B", ink: "#A3431F" },
  { key: "won", name: "Won", prob: 100, fill: "#06D6A0", ink: "#037A5C" },
  { key: "lost", name: "Lost", prob: 0, fill: "#EF476F", ink: "#C2254E" },
];

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const REVENUE_WON = [48000, 32000, 126000, 74000, 188000, 61000, 95000, 140000, 212000, 88000, 236000, 57000];
const DEALS_WON = [1, 1, 2, 1, 2, 1, 1, 1, 2, 1, 1, 1];

const SUMMARY = {
  openValue: 1807500,
  openCount: 22,
  expected: 782425,
  wonThisMonth: 57000,
  wonThisMonthCount: 1,
  winRate: 65,
  won12: 1357000,
};

// Funnel: each deal counts at its current stage and every open stage before it.
const FUNNEL = [
  { stage: "new", count: 37, value: 3164500 },
  { stage: "qualified", count: 31, value: 2846500 },
  { stage: "proposal", count: 25, value: 2384000 },
  { stage: "negotiation", count: 20, value: 1843000 },
  { stage: "won", count: 15, value: 1357000 },
];

// [name, organization, value, close date, late]
const BOARD = {
  new: [
    ["Field App pilot, 40 seats", "Kestrel Aviation", 24000, "Nov 20", true],
    ["Analytics platform, 300 seats", "Meridian Retail", 86500, "Mar 31", false],
    ["Workflow for claims team", "Tidewell Insurance", 41000, "Feb 26", false],
    ["Group-wide reporting suite", "Larkspur Hotels", 65000, "Apr 15", false],
    ["Scheduling add-on", "Pinecrest Schools", 38500, "Mar 12", false],
    ["Data warehouse connector", "Redwood Pharma", 63000, "May 8", false],
  ],
  qualified: [
    ["Analytics renewal, 200 seats", "Northwind Freight", 112000, "Jan 30", false],
    ["Patient intake workflow", "Calder Health", 54000, "Dec 4", true],
    ["Branch performance dashboards", "Brightwater Bank", 96500, "Feb 13", false],
    ["Site safety checklists", "Granite Peak Construction", 28000, "Jan 22", false],
    ["Enterprise licence, phase 1", "Juniper Telecom", 120000, "Mar 5", false],
    ["Matter tracking", "Sable & Finch Legal", 52000, "Jan 16", false],
  ],
  proposal: [
    ["Plant floor analytics", "Ostrava Manufacturing", 148000, "Dec 1", true],
    ["Campus-wide Workflow", "Fennimore University", 72000, "Jan 9", false],
    ["Grid monitoring suite", "Halcyon Energy", 185000, "Feb 20", false],
    ["Newsroom planning tool", "Bluefin Media", 44000, "Dec 18", false],
    ["Permit portal", "Atlas Civic", 92000, "Jan 28", false],
  ],
  negotiation: [
    ["Three-year platform deal", "Ironbridge Logistics", 210000, "Nov 28", true],
    ["Recipe costing module", "Quarry Lane Foods", 64000, "Dec 19", false],
    ["Research data platform", "Corvid Labs", 118000, "Dec 23", false],
    ["Field App expansion, 80 seats", "Kestrel Aviation", 39000, "Dec 15", false],
    ["Claims analytics add-on", "Tidewell Insurance", 55000, "Jan 6", false],
  ],
  won: [
    ["Analytics platform, 500 seats", "Juniper Telecom", 236000, "Nov 24", false],
    ["Guest feedback dashboards", "Larkspur Hotels", 57000, "Dec 3", false],
    ["Workflow, finance team", "Brightwater Bank", 88000, "Oct 17", false],
    ["Supply chain reporting", "Northwind Freight", 130000, "Sep 26", false],
    ["Lab scheduling", "Redwood Pharma", 82000, "Sep 15", false],
  ],
  lost: [
    ["Student portal rebuild", "Pinecrest Schools", 45000, "Nov 12", false],
    ["Fleet analytics", "Ironbridge Logistics", 72000, "Oct 2", false],
    ["Menu planning pilot", "Quarry Lane Foods", 18000, "Sep 19", false],
  ],
};
const OLDER = { won: 10, lost: 5 };

const FOLLOW_UPS = [
  { what: "Send revised pricing for 200 seats", who: "Dana Whitfield", rec: "Northwind Freight", due: "Dec 2", overdue: true },
  { what: "Chase signed order form", who: "Marcus Oyelaran", rec: "Ironbridge Logistics", due: "Dec 4", overdue: true },
  { what: "Book security review call", who: "Priya Raman", rec: "Ostrava Manufacturing", due: "Dec 7", overdue: true },
  { what: "Share case study from a hospital group", who: "Elena Brooks", rec: "Calder Health", due: "Dec 8", overdue: true },
  { what: "Confirm legal contact", who: "Tom Haverford", rec: "Sable & Finch Legal", due: "Dec 8", overdue: true },
  { what: "Demo for the research leads", who: "Ines Calloway", rec: "Corvid Labs", due: "Dec 10", overdue: false },
  { what: "Send draft contract", who: "Ruth Adeyemi", rec: "Quarry Lane Foods", due: "Dec 11", overdue: false },
  { what: "Check budget sign-off", who: "Sam Kowalczyk", rec: "Halcyon Energy", due: "Dec 14", overdue: false },
];

const ACTIVITY = [
  { type: "stage", text: "Moved from Proposal to Negotiation", rec: "Recipe costing module", when: "Today, 10:42" },
  { type: "call", text: "Call with Ruth about the rollout timeline. Wants go-live before March.", rec: "Quarry Lane Foods", when: "Today, 10:15" },
  { type: "email", text: "Sent the security questionnaire back with answers.", rec: "Ostrava Manufacturing", when: "Yesterday, 16:30" },
  { type: "stage", text: "Moved from Negotiation to Won", rec: "Guest feedback dashboards", when: "Dec 3, 11:05" },
  { type: "note", text: "Procurement asked for a three-year price lock.", rec: "Ironbridge Logistics", when: "Dec 2, 14:20" },
  { type: "call", text: "Intro call with Elena. Pain point is paper intake forms.", rec: "Calder Health", when: "Dec 1, 09:30" },
];

// ---- formatting ----
const money = (n) => "$" + Math.round(n).toLocaleString("en-US");
const moneyShort = (n) =>
  n >= 1e6 ? "$" + (n / 1e6).toFixed(2).replace(/\.?0+$/, "") + "M" : n >= 1000 ? "$" + Math.round(n / 1000) + "k" : "$" + n;
const stage = (k) => STAGES.find((s) => s.key === k);
const colTotals = (k) => {
  const cards = BOARD[k];
  const value = cards.reduce((a, c) => a + c[2], 0);
  return { count: cards.length, value, expected: (value * stage(k).prob) / 100 };
};

// ---- charts (inline SVG) ----
function niceMax(v) {
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  return Math.ceil(v / p / 0.5) * 0.5 * p;
}

function axisFrame({ w, h, pad, max, ticks, fmt, labels, grid, axisInk, font }) {
  let s = "";
  for (let i = 0; i <= ticks; i++) {
    const v = (max / ticks) * i;
    const y = h - pad.b - ((h - pad.t - pad.b) * i) / ticks;
    s += `<line x1="${pad.l}" x2="${w - pad.r}" y1="${y}" y2="${y}" stroke="${grid}" stroke-width="1"/>`;
    s += `<text x="${pad.l - 10}" y="${y + 4}" text-anchor="end" fill="${axisInk}" font-family="${font}" font-size="11">${fmt(v)}</text>`;
  }
  const step = (w - pad.l - pad.r) / labels.length;
  labels.forEach((l, i) => {
    s += `<text x="${pad.l + step * i + step / 2}" y="${h - pad.b + 20}" text-anchor="middle" fill="${axisInk}" font-family="${font}" font-size="11">${l}</text>`;
  });
  return { s, step };
}

function lineChart(el, o) {
  const w = o.w || 640, h = o.h || 240, pad = { t: 16, r: 16, b: 32, l: 56 };
  const max = niceMax(Math.max(...o.values));
  const f = axisFrame({ w, h, pad, max, ticks: 5, fmt: moneyShort, labels: o.labels, grid: o.grid || "#E3EAEC", axisInk: o.axisInk || "#5B7680", font: "JetBrains Mono" });
  const pts = o.values.map((v, i) => [pad.l + f.step * i + f.step / 2, h - pad.b - ((h - pad.t - pad.b) * v) / max]);
  const d = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ");
  const area = d + ` L ${pts[pts.length - 1][0]} ${h - pad.b} L ${pts[0][0]} ${h - pad.b} Z`;
  const id = "g" + Math.random().toString(36).slice(2, 7);
  el.innerHTML = `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="${o.label || ""}">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${o.color}" stop-opacity=".28"/><stop offset="1" stop-color="${o.color}" stop-opacity="0"/></linearGradient></defs>
    ${f.s}
    ${o.fill === false ? "" : `<path d="${area}" fill="url(#${id})"/>`}
    <path d="${d}" fill="none" stroke="${o.stroke || o.color}" stroke-width="${o.width || 2.5}" stroke-linejoin="round" stroke-linecap="round"/>
    ${pts.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="${i === pts.length - 1 ? 5 : 3}" fill="${i === pts.length - 1 ? (o.stroke || o.color) : "#fff"}" stroke="${o.stroke || o.color}" stroke-width="2"/>`).join("")}
  </svg>`;
}

function barChart(el, o) {
  const w = o.w || 640, h = o.h || 240, pad = { t: 16, r: 16, b: 32, l: 40 };
  const max = Math.max(...o.values) + 1;
  const f = axisFrame({ w, h, pad, max, ticks: max, fmt: (v) => Math.round(v), labels: o.labels, grid: o.grid || "#E3EAEC", axisInk: o.axisInk || "#5B7680", font: "JetBrains Mono" });
  const bw = f.step * (o.barWidth || 0.56);
  const bars = o.values.map((v, i) => {
    const bh = ((h - pad.t - pad.b) * v) / max;
    const x = pad.l + f.step * i + (f.step - bw) / 2;
    return `<rect x="${x}" y="${h - pad.b - bh}" width="${bw}" height="${bh}" rx="${o.radius ?? 4}" fill="${i === o.values.length - 1 && o.current ? o.current : o.color}"/>`;
  }).join("");
  el.innerHTML = `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="${o.label || ""}">${f.s}${bars}</svg>`;
}

// Show the dashboard, or the pipeline when the address ends in #pipeline.
function route() {
  const view = location.hash === "#pipeline" ? "pipeline" : "dashboard";
  document.querySelectorAll("[data-view]").forEach((v) => (v.hidden = v.dataset.view !== view));
  document.querySelectorAll("[data-nav]").forEach((n) => n.classList.toggle("current", n.dataset.nav === view));
}
window.addEventListener("hashchange", route);
