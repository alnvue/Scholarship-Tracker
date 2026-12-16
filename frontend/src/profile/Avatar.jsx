import { Icon } from "../Parts.jsx";
import Border from "./Borders.jsx";

// Your picture in a circle, with the border you're wearing. `size` is the width of the picture.
export default function Avatar({ profile, size = 32, border }) {
  const initials = (profile?.name || "")
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => [...word][0])
    .filter((_, i, all) => i === 0 || i === all.length - 1)
    .join("")
    .toUpperCase();
  const worn = border === undefined ? profile?.border : border;

  return (
    <span className="pf-avatar" style={{ width: size, height: size, fontSize: size * 0.38 }}>
      {profile?.photo ? <img src={profile.photo} alt="" /> : <span className="pf-blank">{initials || <Icon name="user" size={size * 0.55} />}</span>}
      {worn && <Border id={worn} />}
    </span>
  );
}
