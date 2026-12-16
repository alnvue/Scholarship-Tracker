import { useEffect, useRef, useState } from "react";
import { Icon } from "../Parts.jsx";
import Avatar from "./Avatar.jsx";

const ITEMS = [
  { id: "profile", label: "Profile", icon: "user" },
  { id: "achievements", label: "Achievements", icon: "trophy" },
];

// Your picture in the top right corner, with a small menu
export default function ProfileMenu({ profile, view, onNavigate }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => !wrap.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => {
      if (e.key === "Escape") {
        setOpen(false);
        wrap.current?.querySelector("button")?.focus();
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="pf-menu" ref={wrap}>
      <button type="button" className="pf-menu-btn" onClick={() => setOpen((v) => !v)} aria-haspopup="menu" aria-expanded={open} aria-label="Your profile menu" title={profile?.name || "Your profile"}>
        <Avatar profile={profile} size={34} />
      </button>
      {open && (
        <div className="pf-menu-pop" role="menu">
          {ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="menuitem"
              className={`nav-item${view === item.id ? " active" : ""}`}
              onClick={() => {
                setOpen(false);
                onNavigate(item.id);
              }}
            >
              <Icon name={item.icon} /> {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
