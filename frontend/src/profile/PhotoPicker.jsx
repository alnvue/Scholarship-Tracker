import { useEffect, useRef, useState } from "react";

const VIEW = 280; // size of the crop circle on screen
const OUTPUT = 512; // size of the saved picture

// Drag and zoom a picture to fit the circle. Saving redraws it at a small size, which also removes
// hidden details a phone adds to photos, like where they were taken.
export default function PhotoPicker({ file, onSave, onClose }) {
  const [image, setImage] = useState(null);
  const [error, setError] = useState("");
  const [zoom, setZoom] = useState(1);
  const [spot, setSpot] = useState({ x: 0, y: 0 }); // how far the picture's middle is from the circle's middle
  const [saving, setSaving] = useState(false);
  const drag = useRef(null);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    let current = true;
    img.onload = () => current && setImage(img);
    img.onerror = () => current && setError("This file can't be opened as a picture. Try a JPEG or PNG.");
    img.src = url;
    return () => {
      current = false;
      URL.revokeObjectURL(url);
    };
  }, [file]);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const base = image ? VIEW / Math.min(image.width, image.height) : 1;
  const width = image ? image.width * base * zoom : 0;
  const height = image ? image.height * base * zoom : 0;

  // Keep the circle fully covered
  const limit = (p, w = width, h = height) => ({
    x: Math.max(-(w - VIEW) / 2, Math.min((w - VIEW) / 2, p.x)),
    y: Math.max(-(h - VIEW) / 2, Math.min((h - VIEW) / 2, p.y)),
  });

  function changeZoom(next) {
    const ratio = next / zoom;
    setZoom(next);
    setSpot((p) => limit({ x: p.x * ratio, y: p.y * ratio }, width * ratio, height * ratio));
  }

  function nudge(e) {
    const move = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] }[e.key];
    if (!move) return;
    e.preventDefault();
    setSpot((p) => limit({ x: p.x + move[0], y: p.y + move[1] }));
  }

  async function save() {
    setSaving(true);
    setError("");
    try {
      const canvas = document.createElement("canvas");
      canvas.width = OUTPUT;
      canvas.height = OUTPUT;
      const ctx = canvas.getContext("2d");
      const s = OUTPUT / VIEW;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, OUTPUT, OUTPUT);
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(image, (VIEW / 2 + spot.x - width / 2) * s, (VIEW / 2 + spot.y - height / 2) * s, width * s, height * s);
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
      if (!blob) throw new Error("The picture couldn't be created.");
      await onSave(blob);
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal pf-crop" role="dialog" aria-modal="true" aria-label="Position your picture">
        <h2 className="card-title">Position your picture</h2>
        {error && <div className="banner t-danger">{error}</div>}
        {image && (
          <>
            <div
              className="pf-crop-view"
              style={{ width: VIEW, height: VIEW }}
              tabIndex={0}
              role="group"
              aria-label="Drag the picture, or use the arrow keys to move it"
              onKeyDown={nudge}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                drag.current = { x: e.clientX - spot.x, y: e.clientY - spot.y };
              }}
              onPointerMove={(e) => drag.current && setSpot(limit({ x: e.clientX - drag.current.x, y: e.clientY - drag.current.y }))}
              onPointerUp={() => (drag.current = null)}
              onPointerCancel={() => (drag.current = null)}
              onWheel={(e) => changeZoom(Math.min(4, Math.max(1, zoom - e.deltaY / 500)))}
            >
              <img src={image.src} alt="" draggable={false} style={{ width, height, left: VIEW / 2 + spot.x - width / 2, top: VIEW / 2 + spot.y - height / 2 }} />
            </div>
            <label className="field">
              <span className="field-label">Zoom</span>
              <input className="range" type="range" min="1" max="4" step="0.01" value={zoom} onChange={(e) => changeZoom(Number(e.target.value))} />
            </label>
          </>
        )}
        <div className="modal-foot">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={save} disabled={!image || saving}>
            {saving ? "Saving…" : "Use this picture"}
          </button>
        </div>
      </div>
    </div>
  );
}
