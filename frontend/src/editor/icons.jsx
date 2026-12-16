// Small line icons for the editor toolbar
const PATHS = {
  undo: "M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11",
  redo: "m15 14 5-5-5-5M20 9H9.5a5.5 5.5 0 0 0 0 11H13",
  alignLeft: "M3 6h18M3 12h12M3 18h16",
  alignCenter: "M3 6h18M6 12h12M4 18h16",
  alignRight: "M3 6h18M9 12h12M5 18h16",
  alignJustify: "M3 6h18M3 12h18M3 18h18",
  bullets: "M9 6h12M9 12h12M9 18h12M4.5 6h.01M4.5 12h.01M4.5 18h.01",
  numbers: "M10 6h11M10 12h11M10 18h11M4 4h1v4M4 8h2M4 14.5a1 1 0 0 1 2 .5L4 18h2.5",
  indent: "M3 6h18M11 12h10M11 18h10M3 10l4 3-4 3",
  outdent: "M3 6h18M11 12h10M11 18h10M7 10l-4 3 4 3",
  link: "M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7",
  unlink: "m18.8 13.3 1.7-1.7a5 5 0 0 0-7-7L11.8 6.3M5.2 10.7l-1.7 1.7a5 5 0 0 0 7 7l1.7-1.7M8 2v3M2 8h3M16 19v3M19 16h3",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM21 21l-4.3-4.3",
  clear: "M4 7V4h16v3M9 20h6M12 4v16M3 3l18 18",
  marker: "m9 11-6 6v3h9l3-3M22 12l-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4",
  spacing: "M11 6h10M11 12h10M11 18h10M5 4v16M3 6l2-2 2 2M3 18l2 2 2-2",
  caret: "m6 9 6 6 6-6",
  close: "M18 6 6 18M6 6l12 12",
  up: "m18 15-6-6-6 6",
  down: "m6 9 6 6 6-6",
  page: "M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6",
  download: "M12 4v11M7 11l5 5 5-5M5 20h14",
  pageNumber: "M6 3h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM14.5 7l1.5-1v5",
  print: "M7 9V3h10v6M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2M7 14h10v7H7z",
  paint: "M5 3h12a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM18 6h2v6h-9v3M9.500 15h3v6h-3z",
  keyboard: "M4 6h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2zM6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10",
  minus: "M5 12h14",
  plus: "M12 5v14M5 12h14",
};

export function EdIcon({ name, size = 16 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
