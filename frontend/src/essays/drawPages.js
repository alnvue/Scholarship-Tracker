import { PAGE_GAP, PAGE_MARGIN } from "../editor/options.js";
import { zoomOf } from "../editor/pagination.js";

// Reads the essay, its footnotes, and its page numbers exactly as it is laid out on screen, then paints it onto one canvas per page.
// Drawing from the on-screen positions means line breaks and page breaks always match the editor.

const SCALE = 3; // 3 x 96 = 288 dots per inch, sharp enough to print

const fontOf = (style) => `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;

// Splits a word into pieces if it was too long for one line and wrapped
function wordPieces(node, start, end) {
  const range = document.createRange();
  const rectOf = (a, b) => {
    range.setStart(node, a);
    range.setEnd(node, b);
    return range.getBoundingClientRect();
  };
  range.setStart(node, start);
  range.setEnd(node, end);
  if (range.getClientRects().length <= 1) return [{ text: node.data.slice(start, end), rect: rectOf(start, end) }];

  const pieces = [];
  let from = start;
  let at = start;
  let top = null;
  for (const char of node.data.slice(start, end)) {
    const rect = rectOf(at, at + char.length);
    if (top !== null && rect.top > top + rect.height / 2) {
      pieces.push({ text: node.data.slice(from, at), rect: rectOf(from, at) });
      from = at;
    }
    top = rect.top;
    at += char.length;
  }
  pieces.push({ text: node.data.slice(from, end), rect: rectOf(from, end) });
  return pieces;
}

// 3 -> "3", "c", or "iii", matching the list style
function listNumber(n, style) {
  if (style === "lower-alpha") {
    let out = "";
    for (let left = n; left > 0; left = Math.floor((left - 1) / 26)) out = String.fromCharCode(97 + ((left - 1) % 26)) + out;
    return out;
  }
  if (style === "lower-roman") {
    const parts = [[1000, "m"], [900, "cm"], [500, "d"], [400, "cd"], [100, "c"], [90, "xc"], [50, "l"], [40, "xl"], [10, "x"], [9, "ix"], [5, "v"], [4, "iv"], [1, "i"]];
    let out = "";
    let left = n;
    for (const [value, letters] of parts) {
      while (left >= value) {
        out += letters;
        left -= value;
      }
    }
    return out;
  }
  return String(n);
}

// Everything on the page, as a list of simple things to draw. Positions are measured from the
// top left corner of page 1.
function readLayout(root) {
  const ctx = document.createElement("canvas").getContext("2d");
  const origin = root.getBoundingClientRect();
  const zoom = zoomOf(root);
  const fills = []; // highlights, quote bars, underlines, bullets
  const words = [];
  const links = [];

  const place = (r) => ({
    x: (r.left - origin.left) / zoom,
    y: (r.top - origin.top) / zoom,
    w: r.width / zoom,
    h: r.height / zoom,
  });
  const metrics = (font) => {
    ctx.font = font;
    const m = ctx.measureText("x");
    return { ascent: Math.round(m.fontBoundingBoxAscent) };
  };

  for (const quote of root.querySelectorAll("blockquote")) {
    const style = getComputedStyle(quote);
    const box = place(quote.getBoundingClientRect());
    fills.push({ ...box, w: parseFloat(style.borderLeftWidth), color: style.borderLeftColor });
  }

  for (const rule of root.querySelectorAll(".ed-note-rule, hr")) {
    fills.push({ ...place(rule.getBoundingClientRect()), color: getComputedStyle(rule).backgroundColor });
  }

  // Footnote numbers in the essay are added by the style sheet, so they aren't text on the page
  for (const sup of root.querySelectorAll("sup[data-footnote]")) {
    const style = getComputedStyle(sup);
    const font = fontOf(style);
    const r = place(sup.getBoundingClientRect());
    words.push({ text: sup.dataset.number, font, size: parseFloat(style.fontSize), color: "#1f2329", x: r.x, y: r.y + metrics(font).ascent, w: r.w });
  }

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const parent = node.parentElement;
    if (!node.length || parent.closest(".page-space, textarea")) continue;

    const style = getComputedStyle(parent);
    const font = fontOf(style);
    const size = parseFloat(style.fontSize);
    const { ascent } = metrics(font);

    const range = document.createRange();
    range.selectNodeContents(node);
    const rows = [...range.getClientRects()].filter((r) => r.width > 0).map(place);

    const mark = parent.closest("mark");
    if (mark) {
      const color = getComputedStyle(mark).backgroundColor;
      rows.forEach((r) => fills.unshift({ ...r, x: r.x - 1, w: r.w + 2, color }));
    }

    const link = parent.closest("a[href]");
    if (link) rows.forEach((r) => links.push({ ...r, url: link.href }));

    const line = Math.max(1, size / 14);
    const underline = parent.closest("u, a");
    if (underline) {
      const color = getComputedStyle(underline).color;
      rows.forEach((r) => fills.push({ x: r.x, y: r.y + ascent + size * 0.09, w: r.w, h: line, color }));
    }
    const strike = parent.closest("s, del, strike");
    if (strike) {
      const color = getComputedStyle(strike).color;
      rows.forEach((r) => fills.push({ x: r.x, y: r.y + ascent - size * 0.28, w: r.w, h: line, color }));
    }

    for (const match of node.data.matchAll(/[^\s\u200b]+/g)) {
      for (const { text, rect } of wordPieces(node, match.index, match.index + match[0].length)) {
        const r = place(rect);
        words.push({ text, font, size, color: style.color, x: r.x, y: r.y + ascent, w: r.w });
      }
    }
  }

  // Bullets and numbers are drawn by the browser, not stored as text, so work them out here
  for (const item of root.querySelectorAll("li")) {
    const block = item.querySelector("p, h1, h2, h3");
    if (!block) continue;
    const range = document.createRange();
    range.selectNodeContents(block);
    const first = [...range.getClientRects()].find((r) => r.height) || block.getBoundingClientRect();
    const firstText = document.createTreeWalker(block, NodeFilter.SHOW_TEXT).nextNode();
    const blockStyle = getComputedStyle(firstText ? firstText.parentElement : block);
    const baseline = place(first).y + metrics(fontOf(blockStyle)).ascent;

    const style = getComputedStyle(item);
    const font = fontOf(style);
    const size = parseFloat(style.fontSize);
    const { ascent } = metrics(font);
    const left = place(item.getBoundingClientRect()).x;

    if (item.parentElement.nodeName === "OL") {
      const number = item.parentElement.start + [...item.parentElement.children].indexOf(item);
      const text = `${listNumber(number, style.listStyleType)}.`;
      ctx.font = font;
      const w = ctx.measureText(text).width;
      words.push({ text, font, size, color: style.color, x: left - w - ctx.measureText(" ").width, y: baseline, w });
    } else {
      const full = (ascent * 2) / 3;
      const side = (full + 1) / 2;
      fills.push({
        x: left - full - 9,
        y: baseline - ascent + (3 * (ascent - full)) / 2,
        w: side,
        h: side,
        color: style.color,
        shape: style.listStyleType,
      });
    }
  }

  return { fills, words, links };
}

function paint(canvas, page, paper) {
  canvas.width = Math.round(paper.width * SCALE);
  canvas.height = Math.round(paper.height * SCALE);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.scale(SCALE, SCALE);

  // Highlights and quote bars stop at the top and bottom margins
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, PAGE_MARGIN - 8, paper.width, paper.height - 2 * PAGE_MARGIN + 16);
  ctx.clip();
  ctx.translate(0, -page.top);

  for (const f of page.fills) {
    ctx.fillStyle = f.color;
    ctx.strokeStyle = f.color;
    if (f.shape === "disc" || f.shape === "circle") {
      ctx.beginPath();
      ctx.arc(f.x + f.w / 2, f.y + f.h / 2, f.w / 2, 0, Math.PI * 2);
      if (f.shape === "disc") ctx.fill();
      else ctx.stroke();
    } else {
      ctx.fillRect(f.x, f.y, f.w, f.h);
    }
  }
  ctx.restore();

  ctx.translate(0, -page.top);
  ctx.textBaseline = "alphabetic";
  for (const w of page.words) {
    ctx.font = w.font;
    ctx.fillStyle = w.color;
    ctx.fillText(w.text, w.x, w.y);
  }
  return canvas;
}

// Returns one entry per page. Call page.draw() to get its canvas. Pages are drawn one at a time
// because a full-size canvas uses a lot of memory.
export function readPages(root, paper, count) {
  const layout = readLayout(root);
  const pitch = paper.height + PAGE_GAP;

  return Array.from({ length: count }, (_, i) => {
    const top = i * pitch;
    const bottom = top + paper.height;
    const onPage = (y, h = 0) => y + h > top && y < bottom;
    const page = {
      top,
      fills: layout.fills.filter((f) => onPage(f.y, f.h)),
      words: layout.words.filter((w) => onPage(w.y)),
      links: layout.links.filter((l) => onPage(l.y, l.h)),
    };
    return { ...page, draw: () => paint(document.createElement("canvas"), page, paper) };
  });
}
