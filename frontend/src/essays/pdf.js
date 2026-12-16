// Builds a PDF file from the drawn pages.
// Each page is a sharp picture of the essay with invisible text on top, so it looks exactly like the
// editor but you can still select, search, and copy the words. Links stay clickable.

const PT = 72 / 96; // screen pixels to PDF points
const encoder = new TextEncoder();

async function deflate(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

// Canvas pixels are red, green, blue, alpha. A PDF wants only red, green, blue.
// A page with no colors needs just one number per pixel, which makes a much smaller file.
function pixels(canvas) {
  const { data } = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height);

  let colorful = false;
  for (let i = 0; i < data.length && !colorful; i += 4) {
    const spread = Math.max(data[i], data[i + 1], data[i + 2]) - Math.min(data[i], data[i + 1], data[i + 2]);
    colorful = spread > 14; // the default text color is a very slightly blue black
  }
  if (!colorful) {
    const gray = new Uint8Array(data.length / 4);
    for (let i = 0; i < gray.length; i++) gray[i] = data[i * 4 + 1];
    return { space: "/DeviceGray", bytes: gray };
  }

  const out = new Uint8Array((data.length / 4) * 3);
  for (let i = 0, o = 0; i < data.length; i += 4) {
    out[o++] = data[i];
    out[o++] = data[i + 1];
    out[o++] = data[i + 2];
  }
  return { space: "/DeviceRGB", bytes: out };
}

const n = (value) => Number(value.toFixed(3));

function hex(text) {
  let out = "";
  for (let i = 0; i < text.length; i++) out += text.charCodeAt(i).toString(16).padStart(4, "0");
  return out;
}

// Tells PDF readers that every character code is simply its Unicode number
const TO_UNICODE = `/CIDInit /ProcSet findresource begin
12 dict begin
begincmap
/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def
/CMapName /Adobe-Identity-UCS def
/CMapType 2 def
1 begincodespacerange
<0000> <FFFF>
endcodespacerange
100 beginbfrange
${Array.from({ length: 100 }, (_, i) => row(i)).join("\n")}
endbfrange
100 beginbfrange
${Array.from({ length: 100 }, (_, i) => row(i + 100)).join("\n")}
endbfrange
56 beginbfrange
${Array.from({ length: 56 }, (_, i) => row(i + 200)).join("\n")}
endbfrange
endcmap
CMapName currentdict /CMap defineresource pop
end
end`;

function row(high) {
  const h = high.toString(16).padStart(2, "0");
  return `<${h}00> <${h}FF> <${h}00>`;
}

export async function buildPdf(pages, paper, title) {
  const parts = [];
  const offsets = [];
  let size = 0;

  function write(data) {
    const bytes = typeof data === "string" ? encoder.encode(data) : data;
    parts.push(bytes);
    size += bytes.length;
  }
  function object(id, dict, stream) {
    offsets[id] = size;
    write(`${id} 0 obj\n`);
    if (stream) {
      write(`${dict.replace(/>>$/, `/Length ${stream.length} >>`)}\nstream\n`);
      write(stream);
      write("\nendstream");
    } else {
      write(dict);
    }
    write("\nendobj\n");
  }

  const width = n(paper.width * PT);
  const height = n(paper.height * PT);
  const pageId = (i) => 7 + i * 3;

  write("%PDF-1.7\n");
  write(new Uint8Array([37, 226, 227, 207, 211, 10])); // marks the file as binary
  object(1, "<< /Type /Catalog /Pages 2 0 R >>");
  object(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${pageId(i)} 0 R`).join(" ")}] >>`);
  object(3, `<< /Title <FEFF${hex(title)}> /Producer (Scholarship Tracker) >>`);
  object(4, "<< /Type /Font /Subtype /Type0 /BaseFont /Helvetica /Encoding /Identity-H /DescendantFonts [5 0 R] /ToUnicode 6 0 R >>");
  object(
    5,
    "<< /Type /Font /Subtype /CIDFontType2 /BaseFont /Helvetica /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /DW 500 " +
      "/FontDescriptor << /Type /FontDescriptor /FontName /Helvetica /Flags 32 /FontBBox [0 -200 1000 900] /ItalicAngle 0 /Ascent 900 /Descent -200 /CapHeight 700 /StemV 80 >> >>",
  );
  object(6, "<< >>", encoder.encode(TO_UNICODE));

  for (let i = 0; i < pages.length; i++) {
    const page = pages[i];
    const id = pageId(i);
    const up = (y) => n((paper.height - (y - page.top)) * PT); // PDF measures from the bottom

    const text = page.words.map((w) => {
      const chars = `${w.text} `;
      const stretch = n(((w.w * PT) / (w.text.length * 0.5 * w.size * PT)) * 100);
      return `/F1 ${n(w.size * PT)} Tf ${stretch} Tz 1 0 0 1 ${n(w.x * PT)} ${up(w.y)} Tm <${hex(chars)}> Tj`;
    });
    const content = `q ${width} 0 0 ${height} 0 0 cm /Im1 Do Q\nBT 3 Tr\n${text.join("\n")}\nET`;

    const links = page.links.map((l) => {
      const url = l.url.replace(/[^\x21-\x7e]/g, encodeURIComponent).replace(/[\\()]/g, "\\$&");
      const box = [n(l.x * PT), up(l.y + l.h), n((l.x + l.w) * PT), up(l.y)].join(" ");
      return `<< /Type /Annot /Subtype /Link /Border [0 0 0] /Rect [${box}] /A << /S /URI /URI (${url}) >> >>`;
    });

    object(
      id,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Contents ${id + 1} 0 R /Annots [${links.join(" ")}] ` +
        `/Resources << /Font << /F1 4 0 R >> /XObject << /Im1 ${id + 2} 0 R >> >> >>`,
    );
    object(id + 1, "<< /Filter /FlateDecode >>", await deflate(encoder.encode(content)));

    const canvas = page.draw();
    const { space, bytes } = pixels(canvas);
    object(
      id + 2,
      `<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace ${space} /BitsPerComponent 8 /Filter /FlateDecode >>`,
      await deflate(bytes),
    );
    canvas.width = 0; // free the memory now
  }

  const total = pageId(pages.length);
  const xref = size;
  write(`xref\n0 ${total}\n0000000000 65535 f \n`);
  for (let id = 1; id < total; id++) write(`${String(offsets[id]).padStart(10, "0")} 00000 n \n`);
  write(`trailer\n<< /Size ${total} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF`);

  return new Blob(parts, { type: "application/pdf" });
}
