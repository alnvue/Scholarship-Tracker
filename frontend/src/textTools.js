export const MAIN_THEMES = ["Leadership", "Community service", "Greater goals"];

const MAX_KEYWORDS = 10;

const THEME_WORDS = {
  Leadership: ["lead", "leader", "leadership", "captain", "president", "team", "organize", "mentor", "guide", "manage", "initiative", "inspire", "founder", "chair"],
  "Community service": ["volunteer", "community", "service", "serve", "help", "neighbor", "nonprofit", "charity", "donate", "local", "outreach", "shelter", "tutor"],
  "Greater goals": ["goal", "future", "dream", "career", "mission", "impact", "change", "vision", "purpose", "passion", "aspire", "ambition", "legacy", "contribute"],
};

// Words that show up in almost every prompt and say nothing about what it is asking
const STOP_WORDS = (
  "a about above after again all also am an and any are as at be because been before being below between both but by can could did do does doing down during each few for from further had has have having he her here hers him his how i if in into is it its just me more most my no nor not now of off on once only or other our out over own same she should so some such than that the their them then there these they this those through to too under until up very was we were what when where which while who whom why will with would you your " +
  "even ever many much might may must shall yet still among within without across along around however whether either neither upon via per let " +
  "essay essays write writing written words word describe explain please applicant applicants scholarship scholarships student students application applications apply applying tell us share discuss " +
  "response responses question questions answer answers prompt topic following include including includes provide provided minimum maximum least limit limited characters character page pages typed submit submission submitted required require requirement requirements eligible eligibility " +
  "award awarded recipient recipients selected committee review reviewed consider considered consideration criteria based reflect reflecting regarding relate related relevant detail details specific specifically example examples " +
  "using use used uses time times way ways thing things person people someone something anything everything one two three first second third new different important able like " +
  "make made makes making take took taken takes get got give gave given want wanted need needed know knew think thought feel felt say said see saw look looked come came go went going become became " +
  "experience experiences story stories describing explaining tell telling long short good great best really"
)
  .split(/\s+/)
  .filter(Boolean);

const MISSPELLINGS = new Map(
  Object.entries({
    teh: "the", recieve: "receive", definately: "definitely", seperate: "separate",
    occured: "occurred", untill: "until", wich: "which", becuase: "because",
    adress: "address", goverment: "government", enviroment: "environment",
    accomodate: "accommodate", acheive: "achieve", beleive: "believe",
    comunity: "community", sucess: "success", sucessful: "successful",
    leadeship: "leadership", responsability: "responsibility", experiance: "experience",
    freind: "friend", thier: "their", alot: "a lot", volunter: "volunteer",
    volonteer: "volunteer", scholorship: "scholarship", grammer: "grammar",
    tommorow: "tomorrow", wierd: "weird", writting: "writing", begining: "beginning",
  })
);

export function tokenize(text) {
  return text.toLowerCase().match(/[a-z]+(?:['’][a-z]+)?/g) || [];
}

// Trims common endings so "volunteering", "volunteered" and "volunteer" count as one word
export function stem(word) {
  let w = word.toLowerCase().replace(/['’]s$/, "");

  if (w.length > 5 && /ing$/.test(w)) w = w.slice(0, -3);
  else if (w.length > 4 && /ed$/.test(w)) w = w.slice(0, -2);
  else if (w.length > 3 && /ies$/.test(w)) w = w.slice(0, -3) + "y";
  else if (w.length > 3 && /[^s]s$/.test(w)) w = w.slice(0, -1);

  if (w.length > 4 && w.endsWith("e")) w = w.slice(0, -1);

  return w;
}

const STOP = new Set(STOP_WORDS);
const STOP_STEMS = new Set(STOP_WORDS.map(stem));

const THEME_STEMS = Object.fromEntries(
  Object.entries(THEME_WORDS).map(([name, words]) => [name, new Set(words.map(stem))])
);
const ALL_THEME_STEMS = new Set(Object.values(THEME_STEMS).flatMap((set) => [...set]));

export function wordCount(text) {
  const m = text.trim().match(/\S+/g);
  return m ? m.length : 0;
}

export function sentenceCount(text) {
  const m = text.match(/[^.!?]+[.!?]+/g);
  return m ? m.length : text.trim() ? 1 : 0;
}

export function limitNote(words, limit) {
  if (!limit) return "";
  if (words > limit) return `${words - limit} over the ${limit}-word limit`;
  return `fits the ${limit}-word limit (${limit - words} to spare)`;
}

// ----- Prompt matching -----

// Picks the few words that carry the meaning of the prompt, most important first
export function promptKeywords(text) {
  const found = new Map();

  tokenize(text).forEach((token, index) => {
    const word = token.replace(/['’]s$/, "");
    if (/['’]/.test(word) || word.length < 3) return;

    const s = stem(word);
    const isTheme = ALL_THEME_STEMS.has(s);

    // Theme words always count, even if they look like filler
    if (!isTheme && (STOP.has(word) || STOP_STEMS.has(s))) return;

    const entry = found.get(s);
    if (entry) entry.count += 1;
    else found.set(s, { stem: s, word, count: 1, index, isTheme });
  });

  const ranked = [...found.values()]
    .map((k) => {
      let weight = 1;
      if (k.isTheme) weight += 3;
      weight += Math.min(k.count - 1, 2); // repeated in the prompt
      if (k.word.length >= 8) weight += 1; // longer words tend to be more specific
      return { stem: k.stem, word: k.word, weight, index: k.index };
    })
    .sort((a, b) => b.weight - a.weight || a.index - b.index);

  const strong = ranked.filter((k) => k.weight >= 2);
  const chosen = strong.length >= 4 ? strong : ranked;

  return chosen.slice(0, MAX_KEYWORDS);
}

export function detectThemes(prompt) {
  const stems = new Set(tokenize(prompt).map(stem));
  return MAIN_THEMES.filter((name) => [...THEME_STEMS[name]].some((s) => stems.has(s)));
}

export function scoreEssay(keywords, detected, essay) {
  const stems = new Set(tokenize(essay.content).map(stem));
  const matched = keywords.filter((k) => stems.has(k.stem));
  const missing = keywords.filter((k) => !stems.has(k.stem));

  const tags = essay.themes.map((t) => t.toLowerCase());
  const tagMatches = detected.filter((d) => tags.includes(d.toLowerCase()));

  const total = keywords.reduce((sum, k) => sum + (k.weight || 1), 0);
  const got = matched.reduce((sum, k) => sum + (k.weight || 1), 0);

  const coverage = total ? got / total : 0;
  const themePart = detected.length ? tagMatches.length / detected.length : 0;

  return { score: Math.round(coverage * 70 + themePart * 30), matched, missing, tagMatches };
}

export function highlightSegments(text, stemSet) {
  return text
    .split(/([A-Za-z]+(?:['’][A-Za-z]+)?)/)
    .map((part, i) => ({ text: part, hit: i % 2 === 1 && stemSet.has(stem(part)) }));
}

// ----- Writing check -----

function matchCase(original, replacement) {
  if (original.length > 1 && original === original.toUpperCase()) return replacement.toUpperCase();
  if (original[0] === original[0].toUpperCase()) return replacement[0].toUpperCase() + replacement.slice(1);
  return replacement;
}

export function checkText(text) {
  const issues = [];
  const add = (start, end, type, message, replacement) =>
    issues.push({ start, end, type, message, replacement });

  const first = text.match(/^\s*([a-z])/);
  if (first) {
    const at = first[0].length - 1;
    add(at, at + 1, "grammar", "Start with a capital letter", first[1].toUpperCase());
  }

  for (const m of text.matchAll(/\b([A-Za-z]+)\s+\1\b/gi)) {
    add(m.index, m.index + m[0].length, "grammar", `Repeated word: "${m[1]}"`, m[1]);
  }

  for (const m of text.matchAll(/[^\S\n]{2,}/g)) {
    add(m.index, m.index + m[0].length, "grammar", "Extra spaces", " ");
  }

  for (const m of text.matchAll(/[^\S\n]+([,.;:!?])/g)) {
    add(m.index, m.index + m[0].length, "grammar", "Space before punctuation", m[1]);
  }

    for (const m of text.matchAll(/[,;](?=[A-Za-z])/g)) {
    add(m.index, m.index + 1, "grammar", "Add a space after the punctuation", m[0] + " ");
  }

  
  for (const m of text.matchAll(/([a-z]{2,})\.([A-Z][a-z])/g)) {
    add(m.index, m.index + m[0].length, "grammar", "Add a space after the period", `${m[1]}. ${m[2]}`);
  }

  for (const m of text.matchAll(/\bi\b(?!\.[a-z])/g)) {
    add(m.index, m.index + 1, "grammar", 'Use a capital "I"', "I");
  }

  for (const m of text.matchAll(/([.!?]["”')\]]*\s+)([a-z])/g)) {
    const before = text.slice(Math.max(0, m.index - 6), m.index + 1).toLowerCase();
    if (/(?:^|[^a-z])(?:e\.g|i\.e|etc|vs|dr|mr|mrs|ms|u\.s|st|inc)\.$/.test(before)) continue;
    const at = m.index + m[1].length;
    add(at, at + 1, "grammar", "Capitalize the first word of a sentence", m[2].toUpperCase());
  }

  for (const m of text.matchAll(/\b[A-Za-z]+\b/g)) {
    const fix = MISSPELLINGS.get(m[0].toLowerCase());
    if (fix) {
      add(m.index, m.index + m[0].length, "spelling", `Possible misspelling: "${m[0]}"`, matchCase(m[0], fix));
    }
  }

  
  for (const m of text.matchAll(/\b(very|really|basically|literally|actually|stuff)\b/gi)) {
    add(m.index, m.index + m[0].length, "style", `Weak word: "${m[0]}". Cut it or use a stronger word.`);
  }

  for (const m of text.matchAll(/[^.!?\n]+[.!?]*/g)) {
    const n = wordCount(m[0]);
    if (n > 40) {
      const lead = m[0].length - m[0].trimStart().length;
      add(m.index + lead, m.index + m[0].length, "style", `Long sentence (${n} words). Consider splitting it.`);
    }
  }

  return issues.sort((a, b) => a.start - b.start);
}

export function applyFix(text, issue) {
  return text.slice(0, issue.start) + issue.replacement + text.slice(issue.end);
}

export function applyAllFixes(text, issues) {
  const fixable = issues
    .filter((i) => i.replacement !== undefined)
    .sort((a, b) => b.start - a.start);

  let result = text;
  let limit = Infinity;

  for (const issue of fixable) {
    if (issue.end > limit) continue; // overlaps a fix already applied
    result = applyFix(result, issue);
    limit = issue.start;
  }

  return result;
}

export function pickFixes(issues) {
  const fixable = issues
    .filter((i) => i.replacement !== undefined)
    .sort((a, b) => b.start - a.start);

  const picked = [];
  let limit = Infinity;

  for (const issue of fixable) {
    if (issue.end > limit) continue; // overlaps a fix already picked
    picked.push(issue);
    limit = issue.start;
  }

  return picked;
}