// Search, filters, and sorting shared by My Scholarships and the Scholarship Database.
// Tracker items call the sponsor "provider"; database listings call it "sponsor". Both work here.
import { STATUSES, daysFromToday, normalizeStatus } from "../scholarshipUtils.js";

export const EDUCATION_LEVELS = ["High school", "Undergraduate", "Graduate", "Doctoral", "Vocational / trade"];
export const CITIZENSHIP_OPTIONS = [
  "Open to all",
  "U.S. citizen",
  "U.S. citizen or permanent resident",
  "DACA students eligible",
  "International students eligible",
];
export const AWARD_TYPES = ["One-time", "Renewable", "Tuition only", "Varies"];

export const DEADLINE_OPTIONS = [
  ["any", "Any deadline"],
  ["7", "Due in 7 days"],
  ["30", "Due in 30 days"],
  ["90", "Due in 90 days"],
  ["open", "Still open"],
  ["closed", "Closed"],
];
export const AMOUNT_OPTIONS = [
  ["", "Any amount"],
  ["500", "$500+"],
  ["1000", "$1,000+"],
  ["2500", "$2,500+"],
  ["5000", "$5,000+"],
  ["10000", "$10,000+"],
];
export const SORTS = [
  ["status", "Status (researched to declined)"],
  ["deadline", "Deadline (soonest)"],
  ["amount-desc", "Award (highest)"],
  ["amount-asc", "Award (lowest)"],
  ["name", "Name (A–Z)"],
  ["newest", "Newest added"],
];

export const EMPTY_FILTERS = {
  q: "",
  status: "",
  major: "",
  location: "",
  level: "",
  citizenship: "",
  awardType: "",
  minAmount: "",
  deadline: "any",
  gpa: "",
  saved: "",
  researched: "",
};

export const sponsorOf = (s) => s.provider ?? s.sponsor ?? "";

// All the text a keyword search looks through
function searchText(s) {
  return [
    s.name, sponsorOf(s), s.description, s.eligibility, s.majors, s.location, s.requirements,
    s.required_documents, s.award_type, s.education_level, s.citizenship, s.source,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

// A field with no restriction ("", "Any major", "Nationwide") counts as a match,
// because a student filtering by their own major still qualifies for those.
const OPEN_WORDS = /\b(any|all|open|nationwide|none)\b/i;

function fieldAllows(field, wanted) {
  if (!wanted) return true;
  const value = (field || "").trim();
  if (!value || OPEN_WORDS.test(value)) return true;
  return value.toLowerCase().includes(wanted.trim().toLowerCase());
}

function deadlineMatches(s, rule) {
  if (rule === "any") return true;
  if (!s.deadline) return false;
  const left = daysFromToday(s.deadline);
  if (rule === "closed") return left < 0;
  if (rule === "open") return left >= 0;
  return left >= 0 && left <= Number(rule);
}

export function matches(s, f) {
  if (f.q) {
    const text = searchText(s);
    if (!f.q.toLowerCase().split(/\s+/).filter(Boolean).every((word) => text.includes(word))) return false;
  }
  if (f.status && (!s.status || normalizeStatus(s.status) !== f.status)) return false;
  if (!fieldAllows(s.majors, f.major)) return false;
  if (!fieldAllows(s.location, f.location)) return false;
  if (!fieldAllows(s.education_level, f.level)) return false;
  if (f.citizenship && f.citizenship !== "Open to all" && !fieldAllows(s.citizenship, f.citizenship)) return false;
  if (f.awardType && (s.award_type || "") !== f.awardType) return false;
  if (f.minAmount && !((Number(s.amount) || 0) >= Number(f.minAmount))) return false;
  if (!deadlineMatches(s, f.deadline)) return false;
  if (f.gpa !== "" && s.min_gpa != null && s.min_gpa !== "" && Number(s.min_gpa) > Number(f.gpa)) return false;
  if (f.saved === "saved" && !s.tracker_id) return false;
  if (f.saved === "not" && s.tracker_id) return false;
  if (f.researched === "yes" && !s.researched) return false;
  if (f.researched === "no" && s.researched) return false;
  return true;
}

// Upcoming deadlines first (soonest at the top), then closed ones, then ones with no deadline
function deadlineKey(s) {
  if (!s.deadline) return [2, 0];
  const left = daysFromToday(s.deadline);
  return left >= 0 ? [0, left] : [1, -left];
}

export function sortItems(list, sortBy) {
  const copy = [...list];
  const amount = (s) => Number(s.amount) || 0;

  if (sortBy === "amount-desc") copy.sort((a, b) => amount(b) - amount(a));
  else if (sortBy === "amount-asc") copy.sort((a, b) => amount(a) - amount(b));
  else if (sortBy === "name") copy.sort((a, b) => a.name.localeCompare(b.name));
  else if (sortBy === "newest") copy.sort((a, b) => (b.created_at || "").localeCompare(a.created_at || "") || b.id - a.id);
  else
    copy.sort((a, b) => {
      if (sortBy === "status") {
        // Same order as the status menu. Within a status, the soonest deadline comes first.
        const gap = STATUSES.indexOf(normalizeStatus(a.status)) - STATUSES.indexOf(normalizeStatus(b.status));
        if (gap) return gap;
      }
      const [ga, va] = deadlineKey(a);
      const [gb, vb] = deadlineKey(b);
      return ga - gb || va - vb;
    });

  return copy;
}

const money = (n) => `$${Number(n).toLocaleString("en-US")}+`;

// The chips that show which filters are on. Each one can be removed on its own.
export function activeFilters(f) {
  const chips = [];
  const add = (key, label) => chips.push({ key, label });

  if (f.q) add("q", `"${f.q}"`);
  if (f.status) add("status", `Status: ${f.status}`);
  if (f.major) add("major", `Major: ${f.major}`);
  if (f.location) add("location", `Location: ${f.location}`);
  if (f.level) add("level", `Level: ${f.level}`);
  if (f.citizenship) add("citizenship", `Citizenship: ${f.citizenship}`);
  if (f.awardType) add("awardType", `Award: ${f.awardType}`);
  if (f.minAmount) add("minAmount", `Award ${money(f.minAmount)}`);
  if (f.deadline !== "any") add("deadline", DEADLINE_OPTIONS.find(([v]) => v === f.deadline)?.[1]);
  if (f.gpa !== "") add("gpa", `My GPA: ${f.gpa}`);
  if (f.saved) add("saved", f.saved === "saved" ? "In my tracker" : "Not in my tracker");
  if (f.researched) add("researched", f.researched === "yes" ? "Researched" : "Not researched");

  return chips;
}

// Values people have already typed, offered as suggestions in the filter boxes
export function knownValues(items, key) {
  const seen = new Map();
  for (const s of items) {
    for (const part of String(s[key] || "").split(/[,;]+/)) {
      const value = part.trim();
      if (value && !OPEN_WORDS.test(value) && !seen.has(value.toLowerCase())) seen.set(value.toLowerCase(), value);
    }
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b));
}

// Search suggestions: names, sponsors, majors, and locations that contain what was typed
export function suggestionsFor(items, query, limit = 6) {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const out = [];
  const seen = new Set();
  const push = (value, kind) => {
    const key = value.toLowerCase();
    if (!value || seen.has(key) || !key.includes(q) || key === q) return;
    seen.add(key);
    out.push({ value, kind, starts: key.startsWith(q) });
  };

  for (const s of items) push(s.name, "Scholarship");
  for (const s of items) push(sponsorOf(s), "Sponsor");
  for (const v of knownValues(items, "majors")) push(v, "Major");
  for (const v of knownValues(items, "location")) push(v, "Location");

  out.sort((a, b) => Number(b.starts) - Number(a.starts));
  return out.slice(0, limit);
}
