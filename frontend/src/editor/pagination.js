import { Extension } from "@tiptap/react";
import { Plugin, PluginKey, TextSelection } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { listFootnotes } from "./footnote.js";
import { NOTE_SPACE, PAGE_GAP, PAGE_MARGIN } from "./options.js";

// Splits the essay into real pages.
//
// The essay itself is never changed: it is still saved as one document. After each edit this file
// measures where every line sits, works out which lines start a new page, and adds empty space in
// front of them so they land below the page edge. EssayEditor.jsx draws the sheets of paper.

const pageKey = new PluginKey("pagination");
const HEADING = "heading";

// Distance from the top of one page to the top of the next
export const pagePitch = (paper) => paper.height + PAGE_GAP;

// How much the page is zoomed. Measurements are divided by this to get real page sizes.
export const zoomOf = (wrap) => wrap.getBoundingClientRect().width / wrap.offsetWidth || 1;

// ----- Measuring -----

// Finds each line in a paragraph. Returns the top and bottom of every line.
function measureLines(dom, originTop, zoom) {
  const box = dom.getBoundingClientRect();
  const range = document.createRange();
  range.selectNodeContents(dom);

  // Raised footnote numbers would look like lines of their own, so leave them out
  const spot = (r) => `${r.left} ${r.top}`;
  const raised = new Set([...dom.querySelectorAll("sup")].map((el) => spot(el.getBoundingClientRect())));

  const rows = [];
  for (const r of range.getClientRects()) {
    if (!r.height || raised.has(spot(r))) continue;
    const row = rows[rows.length - 1];
    const middle = (r.top + r.bottom) / 2;
    if (!row || middle > row.bottom) {
      rows.push({ top: r.top, bottom: r.bottom });
    } else {
      row.top = Math.min(row.top, r.top);
      row.bottom = Math.max(row.bottom, r.bottom);
    }
  }
  if (!rows.length) rows.push({ top: box.top, bottom: box.bottom });

  // Lines touch each other, so the edge between two lines is halfway between their letters
  return rows.map((row, i) => ({
    top: ((i === 0 ? box.top : (rows[i - 1].bottom + row.top) / 2) - originTop) / zoom,
    bottom: ((i === rows.length - 1 ? box.bottom : (row.bottom + rows[i + 1].top) / 2) - originTop) / zoom,
  }));
}

// Finds the editor position of the first character on the line whose top is `lineTop`
function lineStartPos(view, dom, lineTop, originTop, zoom) {
  const pieces = [];
  let total = 0;
  const walker = document.createTreeWalker(dom, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const length = node.nodeType === 3 ? node.length : node.nodeName === "BR" ? 1 : 0;
    if (!length) continue;
    pieces.push({ node, start: total, length });
    total += length;
  }

  const locate = (i) => pieces.find((p) => i < p.start + p.length);
  const range = document.createRange();
  function isBefore(i) {
    const { node, start } = locate(i);
    if (node.nodeType === 3) {
      range.setStart(node, i - start);
      range.setEnd(node, i - start + 1);
    } else {
      range.selectNode(node);
    }
    const r = range.getBoundingClientRect();
    return ((r.top + r.bottom) / 2 - originTop) / zoom < lineTop;
  }

  let low = 0;
  let high = total;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (isBefore(mid)) low = mid + 1;
    else high = mid;
  }
  if (low >= total) return null;

  const { node, start } = locate(low);
  if (node.nodeType === 3) return view.posAtDOM(node, low - start);
  return view.posAtDOM(node.parentNode, [...node.parentNode.childNodes].indexOf(node));
}

// Measures how tall each footnote is, using a hidden copy of the footnote layout
function measureNotes(wrap, texts, font, zoom) {
  if (!texts.length) return [];
  const probe = document.createElement("div");
  probe.className = "ed-note ed-note-probe";
  probe.style.fontFamily = font;
  probe.innerHTML = '<span class="ed-note-number"></span><div class="ed-note-body"><div class="ed-note-text"></div></div>';
  wrap.append(probe);
  const body = probe.querySelector(".ed-note-text");
  const heights = texts.map((text) => {
    body.textContent = `${text}\u200b`;
    return probe.getBoundingClientRect().height / zoom;
  });
  probe.remove();
  return heights;
}

// ----- Choosing where pages break -----

// Picks the line that should start the next page when line `at` doesn't fit.
// Avoids leaving a single line alone on a page, or a heading at the bottom with no text under it.
function chooseBreak(lines, at, pageStart) {
  let pick = at;
  const { index, count } = lines[at];
  if (count >= 3 && index === count - 1) pick -= 1;
  if (lines[pick].index === 1) pick -= 1;
  while (lines[pick].index === 0 && pick - 1 > pageStart && lines[pick - 1].type === HEADING) {
    pick -= 1 + lines[pick - 1].index;
  }
  return pick > pageStart ? pick : at;
}

function findBreaks(view, paper, wrap) {
  const originTop = view.dom.getBoundingClientRect().top;
  const zoom = zoomOf(wrap);
  const lines = [];

  // Footnotes and page numbers use the font the essay starts with
  const firstText = document.createTreeWalker(view.dom, NodeFilter.SHOW_TEXT).nextNode();
  const font = getComputedStyle(firstText?.parentElement || view.dom).fontFamily;
  const texts = listFootnotes(view.state.doc).map((f) => f.text);
  const heights = measureNotes(wrap, texts, font, zoom);
  const roomFor = (notes) => (notes.length ? notes.reduce((sum, i) => sum + heights[i], NOTE_SPACE) : 0);
  let counted = 0;

  view.state.doc.descendants((node, pos) => {
    const isLine = node.type.name === "horizontalRule";
    if (!node.isTextblock && !isLine) return true;
    const dom = view.nodeDOM(pos);
    if (!dom?.getBoundingClientRect) return false;
    const rows = measureLines(dom, originTop, zoom);
    rows.forEach((row) => (row.notes = []));
    for (const sup of dom.querySelectorAll("sup[data-footnote]")) {
      const box = sup.getBoundingClientRect();
      const middle = ((box.top + box.bottom) / 2 - originTop) / zoom;
      (rows.findLast((row) => row.top <= middle) || rows[0]).notes.push(counted++);
    }
    rows.forEach((row, index) => {
      lines.push({ ...row, index, count: rows.length, type: node.type.name, pos, size: node.nodeSize, dom, forced: !!node.attrs.pageBreak && index === 0 });
    });
    return false;
  });

  const breaks = [];
  const pageNotes = [[]]; // which footnotes belong on each page
  let page = 0;
  let pageStart = 0;
  let shift = 0; // how far the gaps added so far have pushed the text down

  for (let i = 0; i < lines.length; i++) {
    const notes = [...pageNotes[page], ...lines[i].notes];
    const limit = page * pagePitch(paper) + paper.height - PAGE_MARGIN - roomFor(notes);
    if (i === pageStart || (!lines[i].forced && lines[i].bottom + shift <= limit + 0.5)) {
      pageNotes[page] = notes;
      continue;
    }

    const at = lines[i].forced ? i : chooseBreak(lines, i, pageStart);
    const line = lines[at];
    // Lines from here on move to the next page and take their footnotes with them
    const moved = new Set(lines.slice(at, i).flatMap((l) => l.notes));
    pageNotes[page] = pageNotes[page].filter((n) => !moved.has(n));
    page += 1;
    pageNotes[page] = [...line.notes];
    const nextTop = page * pagePitch(paper) + PAGE_MARGIN;

    if (line.index === 0) {
      // The margin above a paragraph is measured from the end of the one before it
      const space = nextTop - (lines[at - 1].bottom + shift);
      breaks.push({ kind: "block", from: line.pos, to: line.pos + line.size, space });
    } else {
      const pos = lineStartPos(view, line.dom, line.top, originTop, zoom);
      if (pos !== null) breaks.push({ kind: "line", from: pos, space: nextTop - (line.top + shift) });
    }

    shift = nextTop - line.top;
    pageStart = at;
    i = at;
  }

  // Footnotes stack up from the bottom margin of their page
  const notes = [];
  const rules = [];
  pageNotes.forEach((list, p) => {
    if (!list.length) return;
    let top = p * pagePitch(paper) + paper.height - PAGE_MARGIN - roomFor(list);
    rules.push(top + NOTE_SPACE / 2);
    top += NOTE_SPACE;
    for (const index of list) {
      notes.push({ index, text: texts[index], top });
      top += heights[index];
    }
  });

  return { breaks, layout: { pages: page + 1, notes, rules, font } };
}

// ----- Moving the cursor across a page break -----

const sameLine = (a, b) => {
  const inside = (x, y) => (x.top + x.bottom) / 2 > y.top && (x.top + x.bottom) / 2 < y.bottom;
  return inside(a, b) || inside(b, a); // a raised footnote number is shorter than its line
};

// The gaps that fall in the middle of the paragraph between `start` and `end`
function gapsInside(state, start, end) {
  return pageKey
    .getState(state)
    .find(start, end)
    .filter((d) => d.from === d.to && d.from > start && d.from < end)
    .map((d) => d.from);
}

// The last spot on the page above a gap: just before the space (or letter) that ends the line
function lastSpotAbove(doc, gap) {
  const isPair = /[\uD800-\uDBFF][\uDC00-\uDFFF]$/.test(doc.textBetween(Math.max(0, gap - 2), gap, "\n", " "));
  return gap - (isPair ? 2 : 1);
}

function moveCursor(view, pos, extend) {
  const { tr, doc, selection } = view.state;
  view.dispatch(tr.setSelection(TextSelection.create(doc, extend ? selection.anchor : pos, pos)).scrollIntoView());
  return true;
}

// Left arrow at the top of a page, and the End key on the last line of a page
function stepOverGap(view, event) {
  const { doc, selection } = view.state;
  const { head, $head } = selection;
  if (event.altKey || !$head.parent.isTextblock) return false;
  if (!selection.empty && !event.shiftKey) return false;
  const start = $head.start();

  for (const gap of gapsInside(view.state, start, $head.end())) {
    if (event.key === "ArrowLeft" && head === gap && !event.metaKey) {
      if (!event.ctrlKey) return moveCursor(view, lastSpotAbove(doc, gap), event.shiftKey);
      const word = doc.textBetween(start, gap, "\n", " ").match(/\S*\s*$/)[0];
      return moveCursor(view, gap - Math.max(1, word.length), event.shiftKey);
    }
    if (event.key === "End" && !event.ctrlKey && head < gap) {
      if (sameLine(view.coordsAtPos(head, 1), view.coordsAtPos(gap - 1, -1))) {
        return moveCursor(view, lastSpotAbove(doc, gap), event.shiftKey);
      }
    }
  }
  return false;
}

// Clicking past the end of a page's last line should stay on that page
function clickNearGap(view, pos, event) {
  if (event.shiftKey || !view.state.selection.empty) return false;
  const $pos = view.state.doc.resolve(pos);
  if (!$pos.parent.isTextblock || !gapsInside(view.state, $pos.start(), $pos.end()).includes(pos)) return false;
  if (event.clientY > view.coordsAtPos(pos - 1, -1).bottom + PAGE_MARGIN) return false;
  return moveCursor(view, lastSpotAbove(view.state.doc, pos), false);
}

// Browsers lose their place when Up or Down has to jump the gap in the middle of a paragraph,
// so move the cursor to the nearest letter on the other side of the gap ourselves.
function crossPage(view, event) {
  const up = event.key === "ArrowUp";
  if ((!up && event.key !== "ArrowDown") || event.ctrlKey || event.metaKey || event.altKey) return false;

  const { selection } = view.state;
  const { head, $head } = selection;
  if (!$head.parent.isTextblock || (!selection.empty && !event.shiftKey)) return false;
  const start = $head.start();
  const end = $head.end();

  // Where the letter just before `pos` ends
  const at = (pos) => view.coordsAtPos(pos, -1);

  for (const gap of gapsInside(view.state, start, end)) {
    const above = at(gap - 1);
    const below = at(gap + 1);
    const here = up && head === gap ? below : view.coordsAtPos(head, up ? -1 : 1);
    if (up ? head < gap || !sameLine(here, below) : head >= gap || !sameLine(here, above)) continue;

    const left = head === gap ? view.dom.querySelector(".page-space").getBoundingClientRect().left : here.left;
    const row = up ? above : below;
    const step = up ? -1 : 1;
    let best = up ? gap - 1 : gap + 1;
    let distance = Infinity;
    for (let pos = best; pos > start && pos <= end; pos += step) {
      const c = at(pos);
      if (!sameLine(c, row)) break;
      if (Math.abs(c.left - left) < distance) {
        distance = Math.abs(c.left - left);
        best = pos;
      }
    }

    return moveCursor(view, best, event.shiftKey);
  }
  return false;
}

// ----- The editor plugin -----

function spacer(space) {
  return () => {
    const el = document.createElement("span");
    el.className = "page-space";
    el.contentEditable = "false";
    el.style.height = `${space}px`;
    return el;
  };
}

function toDecorations(doc, breaks) {
  return DecorationSet.create(
    doc,
    breaks.map((b) =>
      b.kind === "block"
        ? Decoration.node(b.from, b.to, { class: "page-start", style: `--page-space: ${b.space}px` })
        : Decoration.widget(b.from, spacer(b.space), { side: -1, ignoreSelection: true, key: `page-space-${b.space}` }),
    ),
  );
}

// Options: getPaper() returns the paper size. onLayout({ pages, notes, rules, font }) hears how many
// pages there are and where the footnotes go.
export const Pagination = Extension.create({
  name: "pagination",

  addOptions() {
    return { getPaper: () => null, onLayout: () => {} };
  },

  addProseMirrorPlugins() {
    const { getPaper, onLayout } = this.options;

    return [
      new Plugin({
        key: pageKey,
        state: {
          init: () => DecorationSet.empty,
          apply(tr, old) {
            const breaks = tr.getMeta(pageKey);
            return breaks ? toDecorations(tr.doc, breaks) : old.map(tr.mapping, tr.doc);
          },
        },
        props: {
          decorations: (state) => pageKey.getState(state),
          handleKeyDown: (view, event) => crossPage(view, event) || stepOverGap(view, event),
          handleClick: clickNearGap,
        },
        view(view) {
          let frame = 0;
          let edited = false;
          let last = "[]";
          let lastLayout = "";

          function layout() {
            frame = 0;
            if (view.isDestroyed) return;
            const wrap = view.dom.closest(".ed-page-wrap");
            if (!wrap || !view.dom.offsetWidth) return; // hidden: measured again when it's shown
            if (view.composing) {
              schedule(); // don't disturb accent or other multi-key input
              return;
            }

            // Measure with the old gaps switched off. This happens before the screen is painted.
            wrap.classList.add("measuring");
            let result;
            try {
              result = findBreaks(view, getPaper(), wrap);
            } finally {
              wrap.classList.remove("measuring");
            }

            const nextLayout = JSON.stringify(result.layout);
            if (nextLayout !== lastLayout) {
              lastLayout = nextLayout;
              onLayout(result.layout);
            }
            const next = JSON.stringify(result.breaks);
            const wasEdited = edited;
            edited = false;
            if (next === last) return;
            last = next;

            const tr = view.state.tr.setMeta(pageKey, result.breaks).setMeta("addToHistory", false);
            if (wasEdited && view.hasFocus()) tr.scrollIntoView(); // follow the cursor onto the next page
            view.dispatch(tr);
          }

          function schedule() {
            if (!frame) frame = requestAnimationFrame(layout);
          }

          // Catches everything that isn't typing: opening the tab, changing paper size, fonts loading
          const observer = new ResizeObserver(schedule);
          observer.observe(view.dom);
          document.fonts?.ready.then(schedule);

          return {
            update(_view, before) {
              if (before.doc.eq(view.state.doc)) return;
              edited = true;
              last = ""; // the old gaps moved with the text, so always place them again
              schedule();
            },
            destroy() {
              cancelAnimationFrame(frame);
              observer.disconnect();
            },
          };
        },
      }),
    ];
  },
});
