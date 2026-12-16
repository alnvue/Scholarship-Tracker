import { readPages } from "./drawPages.js";
import { buildPdf } from "./pdf.js";

// The choices in the Download menu
export const FORMATS = [
  { key: "pdf", label: "PDF document (.pdf)" },
  { key: "png", label: "PNG image (.png)" },
  { key: "jpeg", label: "JPEG image (.jpg)" },
];

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Windows doesn't allow these characters in file names
function fileName(title) {
  const clean = title
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100)
    .replace(/[. ]+$/, "");
  return clean || "Untitled essay";
}

function saveFile(blob, name) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}

function toImage(canvas, type) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("The image couldn't be created."))), type, 0.95);
  });
}

// Saves the open essay to the computer. `view` comes from the editor's getPages().
// A PDF holds every page. Images hold one page each, so a longer essay saves one image per page.
export async function downloadEssay(view, title, format) {
  const pages = readPages(view.root, view.paper, view.count);
  const name = fileName(title);

  if (format === "pdf") {
    saveFile(await buildPdf(pages, view.paper, title.trim() || "Untitled essay"), `${name}.pdf`);
    return;
  }

  const ending = format === "png" ? "png" : "jpg";
  for (let i = 0; i < pages.length; i++) {
    const blob = await toImage(pages[i].draw(), `image/${format}`);
    saveFile(blob, pages.length === 1 ? `${name}.${ending}` : `${name} - page ${i + 1}.${ending}`);
    if (i < pages.length - 1) await wait(300); // browsers can drop downloads that start at the same moment
  }
}
