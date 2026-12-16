const SERVER = "http://127.0.0.1:5000";
const API = `${SERVER}/api/scholarships`;
const TRACKER = "http://localhost:5173";
const FIELDS = ["name", "provider", "amount", "deadline", "requirements", "link"];
const $ = (id) => document.getElementById(id);

// This function runs INSIDE the scholarship page, so it must be self-contained.
function extractFromPage() {
  const clean = (t) => (t || "").replace(/\s+/g, " ").trim();
  const bodyText = clean(document.body.innerText);
  const meta = (property) => clean(document.querySelector(`meta[property="${property}"]`)?.content);

  // ----- Name: the first heading or title that sounds like a scholarship -----
  const parts = (t) => clean(t).split(/\s[|–—-]\s/).map((p) => p.trim());
  const generic = /^(apply( now| online)?|home|scholarships?|awards?|grants?|overview|details|welcome|menu|search|financial aid)$/i;
  const names = [
    ...[...document.querySelectorAll("h1")].map((h) => parts(h.innerText)[0]),
    ...parts(meta("og:title")),
    ...parts(document.title),
    ...[...document.querySelectorAll("h2")].slice(0, 5).map((h) => parts(h.innerText)[0]),
  ].filter((n) => n.length > 2 && n.length <= 200 && !generic.test(n));
  const name =
    names.find((n) => /scholarship|grant|award|fellowship|prize|bursary/i.test(n)) || names[0] || parts(document.title)[0] || "";

  // ----- Provider -----
  const provider = meta("og:site_name") || location.hostname.replace(/^www\./, "");

  // ----- Amount: the dollar figure whose surrounding words sound most like an award -----
  let amount = "";
  let amountNote = "";
  let best = 0;
  const money = /\$\s?(\d{1,3}(?:,\d{3})+|\d+)(\.\d{1,2})?\s?(k\b|thousand\b|million\b|billion\b|m\b)?/gi;
  for (const m of bodyText.matchAll(money)) {
    const unit = (m[3] || "").toLowerCase();
    if (/^(m|million|billion)$/.test(unit)) continue; // the total a group has given away, not one award
    let value = Number(m[1].replace(/,/g, "") + (m[2] || ""));
    if (unit) value *= 1000;
    if (!value) continue;

    const before = bodyText.slice(Math.max(0, m.index - 80), m.index).toLowerCase();
    const after = bodyText.slice(m.index + m[0].length, m.index + m[0].length + 50).toLowerCase();
    let score = 1;
    if (/award|scholarship|prize|worth|up to|value|receive|grant|win|amount/.test(before)) score += 2;
    if (/^\S*\s*(award|scholarship|prize|grant|toward|for (one|each|the))/.test(after)) score += 2;
    if (/(fee|cost|income|earn(ing)?s?|salary|budget|donat\w*|raised)[^\w.]+(\w+[^\w.]+){0,2}$/.test(before)) score -= 4;
    if (/^\W*(application |processing |entry )?fee/.test(after)) score -= 4;
    if (/(total|over|more than)\W+$/.test(before)) score -= 2;
    if (score <= best) continue;

    best = score;
    amount = String(value);
    amountNote = "";
    const range = after.match(/^\s*(?:to|-|–|—|and)\s*\$\s?([\d,]+)\s?(k\b)?/);
    if (range) {
      const high = Number(range[1].replace(/,/g, "")) * (range[2] ? 1000 : 1);
      if (high > value) {
        amountNote = `The page says $${value.toLocaleString("en-US")} to $${high.toLocaleString("en-US")}.`;
      }
    }
  }

  // ----- Deadline: dates that come right after words like "deadline" -----
  const months = "jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec";
  const month = `\\b(${months})[a-z]*\\.?`;
  const monthNum = (s) => months.split("|").indexOf(s.slice(0, 3).toLowerCase()) + 1;
  const pad = (n) => String(n).padStart(2, "0");
  const now = new Date();
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const found = [];

  const add = (index, y, mo, d) => {
    let year = y ? Number(y) : now.getFullYear();
    if (year < 100) year += 2000;
    const isoFor = (yr) => `${yr}-${pad(mo)}-${pad(d)}`;
    if (!y && isoFor(year) < today) year += 1; // no year given: the next time that date comes around
    const real = new Date(year, mo - 1, d);
    if (real.getMonth() !== mo - 1 || real.getDate() !== d) return;
    if (found.some((f) => f.index === index)) return;
    found.push({ index, iso: isoFor(year), guessed: !y });
  };

  const day = "(\\d{1,2})(?:st|nd|rd|th)?(?!\\d)";
  for (const m of bodyText.matchAll(new RegExp(`${month}\\s+${day}(?:,?\\s+(\\d{4})(?!\\d))?`, "gi"))) add(m.index, m[3], monthNum(m[1]), +m[2]);
  for (const m of bodyText.matchAll(new RegExp(`\\b${day}\\s+(?:of\\s+)?${month}(?:,?\\s+(\\d{4})(?!\\d))`, "gi"))) add(m.index, m[3], monthNum(m[2]), +m[1]);
  for (const m of bodyText.matchAll(/\b(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})\b/g)) add(m.index, m[3], +m[1], +m[2]);
  for (const m of bodyText.matchAll(/\b(\d{4})-(\d{2})-(\d{2})\b/g)) add(m.index, m[1], +m[2], +m[3]);
  found.sort((a, b) => a.index - b.index);

  const closing = /deadline|due|clos(e|es|ing)\b|apply by|apply before|submit|submission|no later than|until|ends?\b/g;
  const other = /open|begin|start|announce|notif|winner|updated|posted|published/g;
  const lastMatch = (text, pattern) => Math.max(-1, ...[...text.matchAll(pattern)].map((m) => m.index));
  const closingDates = found.filter((f) => {
    const before = bodyText.slice(Math.max(0, f.index - 70), f.index).toLowerCase();
    const at = lastMatch(before, closing);
    return at >= 0 && at > lastMatch(before, other); // the nearest word decides what the date is for
  });
  const pick = closingDates.find((f) => f.iso >= today) || closingDates[0];
  let deadlineNote = "";
  if (pick?.guessed) deadlineNote = "The page gave no year, so check this one.";
  else if (pick && pick.iso < today) deadlineNote = "This date has already passed.";

  // ----- Requirements: text under a heading like "Eligibility" -----
  let requirements = "";
  const headings = [...document.querySelectorAll("h1,h2,h3,h4,h5,h6,strong,b,dt,th")];
  for (const head of headings) {
    const label = clean(head.innerText);
    if (!/eligib|requirement|qualif|who can apply|criteria/i.test(label) || label.length >= 80) continue;

    // Look right after the heading, then after the boxes it sits in
    let node = head;
    for (let up = 0; up < 4 && node && node !== document.body && !requirements; up++) {
      const texts = [];
      for (let el = node.nextElementSibling; el && texts.join(" ").length < 700 && !/^H[1-6]$/.test(el.tagName); el = el.nextElementSibling) {
        const text = clean(el.innerText);
        if (text) texts.push(text);
      }
      requirements = clean(texts.join(" ")).slice(0, 700);
      if (!requirements && node !== head) {
        const rest = clean(node.innerText).replace(label, "").replace(/^[\s:–—-]+/, "");
        requirements = rest.slice(0, 700);
      }
      node = node.parentElement;
    }
    if (requirements) break;
  }

  return { name, provider, amount, amountNote, deadline: pick?.iso || "", deadlineNote, requirements, link: location.href };
}

// ----- Popup logic -----
let draftKey = null; // where this page's details are kept while you work on them

function setStatus(message, isError, link) {
  const el = $("status");
  el.textContent = message;
  el.className = isError ? "error" : "ok";
  if (link) {
    const a = document.createElement("a");
    a.href = link;
    a.target = "_blank";
    a.textContent = "Open it";
    el.append(" ", a);
  }
}

const readForm = () => Object.fromEntries(FIELDS.map((id) => [id, $(id).value.trim()]));

function fillForm(data) {
  FIELDS.forEach((id) => ($(id).value = data[id] || ""));
  $("amount-note").textContent = data.amountNote || "";
  $("deadline-note").textContent = data.deadlineNote || "";

  const missing = [];
  if (!data.deadline) missing.push("deadline");
  if (!data.amount) missing.push("amount");
  if (!data.requirements) missing.push("eligibility");
  if (missing.length) setStatus(`Couldn't find: ${missing.join(", ")}. Check the page and fill in what you can.`, true);
  else setStatus("Check the details, then save.");
}

// Clicking back to the page closes this popup, so keep what was typed until it's saved
function keepDraft() {
  if (draftKey) chrome.storage.session.set({ [draftKey]: readForm() });
}

async function clipPage() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  draftKey = tab?.url ? `draft:${tab.url}` : null;

  if (draftKey) {
    const kept = (await chrome.storage.session.get(draftKey))[draftKey];
    if (kept) {
      FIELDS.forEach((id) => ($(id).value = kept[id] || ""));
      setStatus("Picked up where you left off.");
      return;
    }
  }

  try {
    const [{ result }] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: extractFromPage });
    fillForm(result);
  } catch {
    if (/^https?:/.test(tab?.url || "")) $("link").value = tab.url;
    setStatus("This page can't be read (PDFs, browser pages, and the extension store are blocked). Fill in the details by hand.", true);
  }
}

// Says right away if the tracker isn't running, instead of after you fill everything in
async function checkServer() {
  try {
    const response = await fetch(`${SERVER}/api/statuses`);
    if (response.ok) return true;
  } catch {
    // not running, or the browser blocked it
  }
  const allowed = await chrome.permissions.contains({ origins: [`${SERVER}/*`] });
  setStatus(
    allowed
      ? "Your tracker isn't running. Start it with: python app.py"
      : "The browser is blocking the clipper from your tracker. Open this extension's details and allow access to 127.0.0.1.",
    true,
  );
  return false;
}

$("save").addEventListener("click", async () => {
  const body = { ...readForm(), description: "" };
  body.amount = body.amount.replace(/[$,\s]/g, "") || "0";

  if (!body.name) return setStatus("Add the scholarship's name.", true);
  if (!body.deadline) return setStatus("Add the deadline. The tracker needs one.", true);
  if (Number.isNaN(Number(body.amount))) return setStatus("The award amount should be a number, like 2500.", true);

  $("save").disabled = true;
  try {
    const response = await fetch(API, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      const link = data.duplicate_id ? `${TRACKER}/?scholarship=${data.duplicate_id}` : null;
      setStatus(data.error || `Couldn't save (error ${response.status}).`, true, link);
      $("save").disabled = false;
      return;
    }

    if (draftKey) chrome.storage.session.remove(draftKey);
    draftKey = null;
    setStatus("Saved to your tracker!", false, `${TRACKER}/?scholarship=${data.id}`);
  } catch {
    $("save").disabled = false;
    await checkServer();
  }
});

FIELDS.forEach((id) => $(id).addEventListener("input", keepDraft));

clipPage().then(checkServer);
