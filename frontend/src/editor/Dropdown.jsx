import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { EdIcon } from "./icons.jsx";

// Stops a toolbar click from moving focus out of the essay, so the selection stays put
export const keepSelection = (e) => e.preventDefault();

// A toolbar button that opens a small menu.
// `children` can be a function that receives close(), so a menu item can close the menu.
// Pass `open` and `onOpenChange` to control it from outside (used for the Ctrl+K link shortcut).
export function Dropdown({ label, title, children, width, open: openProp, onOpenChange, className = "", align = "left" }) {
  const [openState, setOpenState] = useState(false);
  const open = openProp ?? openState;
  const setOpen = onOpenChange ?? setOpenState;
  const wrap = useRef(null);
  const menu = useRef(null);
  const [shift, setShift] = useState(0);

  // If the menu would hang off the edge of the window, slide it back on screen
  useLayoutEffect(() => {
    if (!open || !menu.current) {
      setShift(0);
      return;
    }
    const rect = menu.current.getBoundingClientRect();
    const margin = 8;
    if (rect.right > window.innerWidth - margin) setShift(window.innerWidth - margin - rect.right);
    else if (rect.left < margin) setShift(margin - rect.left);
  }, [open]);

  useEffect(() => {
    if (!open) return;

    function onPointer(e) {
      if (wrap.current && !wrap.current.contains(e.target)) setOpen(false);
    }
    function onKey(e) {
      if (e.key === "Escape") setOpen(false);
    }

    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, setOpen]);

  const close = () => setOpen(false);

  return (
    <div className="tb-drop" ref={wrap}>
      <button
        type="button"
        className={`tb-btn tb-drop-btn ${className}`}
        title={title}
        aria-label={title}
        aria-haspopup="true"
        aria-expanded={open}
        onMouseDown={keepSelection}
        onClick={() => setOpen(!open)}
      >
        {label}
        <EdIcon name="caret" size={12} />
      </button>

      {open && (
        <div
          ref={menu}
          className={`tb-menu ${align === "right" ? "tb-menu-right" : ""}`}
          style={{ minWidth: width, transform: shift ? `translateX(${shift}px)` : undefined }}
        >
          {typeof children === "function" ? children(close) : children}
        </div>
      )}
    </div>
  );
}

// One row in a dropdown menu
export function MenuItem({ active, onPick, children, style }) {
  return (
    <button
      type="button"
      className={`tb-item${active ? " active" : ""}`}
      role="menuitemradio"
      aria-checked={!!active}
      onMouseDown={keepSelection}
      onClick={onPick}
      style={style}
    >
      {children}
    </button>
  );
}
