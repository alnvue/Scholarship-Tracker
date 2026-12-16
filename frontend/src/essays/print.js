import { readPages } from "./drawPages.js";

// Prints only the essay, laid out exactly like the editor, instead of the whole web page
export async function printEssay(view, title) {
  const pages = readPages(view.root, view.paper, view.count);
  const urls = [];
  for (const page of pages) {
    const canvas = page.draw();
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) throw new Error("A page couldn't be drawn.");
    urls.push(URL.createObjectURL(blob));
    canvas.width = 0; // free the memory now
  }

  const frame = document.createElement("iframe");
  frame.title = "Print preview";
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
  document.body.append(frame);

  const doc = frame.contentDocument;
  const width = `${view.paper.width / 96}in`;
  const height = `${view.paper.height / 96}in`;
  doc.title = title.trim() || "Untitled essay";
  const style = doc.createElement("style");
  style.textContent = `@page { size: ${width} ${height}; margin: 0 }
    html, body { margin: 0 }
    img { display: block; width: ${width}; height: calc(${height} - 0.5px); break-inside: avoid }
    img + img { break-before: page }`;
  doc.head.append(style);

  await Promise.all(
    urls.map((url) => {
      const img = doc.createElement("img");
      img.src = url;
      doc.body.append(img);
      return img.decode();
    }),
  );

  const cleanUp = () => {
    setTimeout(() => {
      frame.remove();
      urls.forEach((url) => URL.revokeObjectURL(url));
    }, 1000);
  };
  frame.contentWindow.addEventListener("afterprint", cleanUp, { once: true });
  frame.contentWindow.focus();
  frame.contentWindow.print();
}
