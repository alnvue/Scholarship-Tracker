import { useId } from "react";
import { onCircle, range, starPath } from "./art.js";

// Picture borders from the shop. Each is drawn in a 120 x 120 box around a picture with radius 44.
// The ids match ITEMS in shop_db.py.

function Bubbles() {
  const colors = ["#8fd3ff", "#ffb3d9", "#b8f0d0", "#d5c2ff", "#ffe0a3"];
  return (
    <>
      <circle cx="60" cy="60" r="46" fill="none" stroke="#bfe6ff" strokeWidth="3" />
      {range(14).map((i) => {
        const r = [6.5, 4, 5.2, 3.2][i % 4];
        const [x, y] = onCircle(i * 25.7 + (i % 3) * 4, 48 + (i % 3) * 2);
        return (
          <g key={i} className="art-bob" style={{ animationDelay: `${-i * 0.4}s` }}>
            <circle cx={x} cy={y} r={r} fill={colors[i % 5]} fillOpacity="0.85" stroke="#ffffff" strokeWidth="0.8" />
            <circle cx={x - r * 0.35} cy={y - r * 0.35} r={r * 0.25} fill="#ffffff" />
          </g>
        );
      })}
    </>
  );
}

function Sprout() {
  return (
    <>
      <circle cx="60" cy="60" r="47" fill="none" stroke="#7cc47f" strokeWidth="5" />
      <circle cx="60" cy="60" r="47" fill="none" stroke="#a9dfa6" strokeWidth="1.5" strokeDasharray="5 9" strokeLinecap="round" />
      <g className="art-sway" style={{ transformOrigin: "60px 14px" }}>
        <path d="M60 15C60 10 60 8 60 4" stroke="#4f9d57" strokeWidth="3" strokeLinecap="round" fill="none" />
        <path d="M60 7C52 9 43 5 41-3C50-5 59-1 60 7Z" fill="#8fd694" stroke="#4f9d57" strokeWidth="1.4" />
        <path d="M60 5C67 6 76 2 78-6C69-8 61-3 60 5Z" fill="#a6e3a1" stroke="#4f9d57" strokeWidth="1.4" />
      </g>
    </>
  );
}

function Rainbow() {
  const colors = ["#ff6b6b", "#ffa94d", "#ffe066", "#69db7c", "#4dabf7", "#b197fc"];
  return (
    <g className="art-spin">
      {range(6).map((i) => (
        <circle
          key={i}
          cx="60"
          cy="60"
          r="48"
          fill="none"
          stroke={colors[i]}
          strokeWidth="6"
          strokeLinecap="round"
          pathLength="360"
          strokeDasharray="50 310"
          strokeDashoffset={-i * 60}
        />
      ))}
    </g>
  );
}

function Daisies() {
  return (
    <>
      <circle cx="60" cy="60" r="48" fill="none" stroke="#6bb36f" strokeWidth="3" />
      {range(10).map((i) => {
        const [x, y] = onCircle(i * 36, 48);
        const [lx, ly] = onCircle(i * 36 + 18, 48);
        return (
          <g key={i}>
            <ellipse cx={lx} cy={ly} rx="4.5" ry="2.2" fill="#8fce8c" transform={`rotate(${i * 36 + 50} ${lx} ${ly})`} />
            {range(7).map((p) => {
              const [px, py] = onCircle(p * 51.4, 4.4, x, y);
              return <circle key={p} cx={px} cy={py} r="2.7" fill="#ffffff" stroke="#e6e3ef" strokeWidth="0.4" />;
            })}
            <circle cx={x} cy={y} r="2.8" fill="#ffc93c" />
          </g>
        );
      })}
    </>
  );
}

function Neon() {
  return (
    <g className="art-pulse">
      <circle cx="60" cy="60" r="50" fill="none" stroke="#ff4fd8" strokeWidth="8" strokeOpacity="0.22" />
      <circle cx="60" cy="60" r="50" fill="none" stroke="#ff4fd8" strokeWidth="3" />
      <circle cx="60" cy="60" r="46" fill="none" stroke="#29e6ff" strokeWidth="7" strokeOpacity="0.25" />
      <circle cx="60" cy="60" r="46" fill="none" stroke="#29e6ff" strokeWidth="2.2" />
      <circle cx="60" cy="60" r="50" fill="none" stroke="#ffffff" strokeWidth="0.8" strokeOpacity="0.8" />
    </g>
  );
}

function Stars() {
  return (
    <>
      <circle cx="60" cy="60" r="46" fill="none" stroke="#5b6bd6" strokeWidth="3" />
      <circle cx="60" cy="60" r="52" fill="none" stroke="#a5b1ff" strokeWidth="1" strokeDasharray="1 5" strokeLinecap="round" />
      <g className="art-spin">
        {range(6).map((i) => {
          const [x, y] = onCircle(i * 60, 52);
          return <path key={i} d={starPath(x, y, i % 2 ? 4.5 : 7)} fill={i % 2 ? "#fff3b0" : "#ffd43b"} stroke="#e6a700" strokeWidth="0.7" strokeLinejoin="round" />;
        })}
      </g>
    </>
  );
}

function Cat() {
  return (
    <>
      <path d="M22 35L17 1Q33 5 45 18Z" fill="#4a4458" stroke="#332f40" strokeWidth="2" strokeLinejoin="round" />
      <path d="M98 35L103 1Q87 5 75 18Z" fill="#4a4458" stroke="#332f40" strokeWidth="2" strokeLinejoin="round" />
      <path d="M26 26L23 10Q31 13 37 19Z" fill="#ffadc6" />
      <path d="M94 26L97 10Q89 13 83 19Z" fill="#ffadc6" />
      <circle cx="60" cy="60" r="47" fill="none" stroke="#4a4458" strokeWidth="6" />
      <g stroke="#4a4458" strokeWidth="2" strokeLinecap="round">
        <path d="M11 70L-1 67M11 77L0 79M109 70L121 67M109 77L120 79" />
      </g>
      <g className="art-sway" style={{ transformOrigin: "60px 107px" }}>
        <circle cx="60" cy="110" r="5.5" fill="#ffd43b" stroke="#c99700" strokeWidth="1.2" />
        <path d="M60 111v4" stroke="#8a6500" strokeWidth="1.4" strokeLinecap="round" />
      </g>
    </>
  );
}

function Bunny() {
  // One ear, drawn pointing straight up from 0, 0. The ring covers where it starts.
  const ear = (x, lean, delay) => (
    <g transform={`translate(${x} 13) rotate(${lean})`}>
      <g className="art-sway" style={{ transformOrigin: "0 0", animationDelay: delay }}>
        <path d="M-9 3C-14-10-11-32 0-34C11-32 14-10 9 3Z" fill="#ffffff" stroke="#d6336c" strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M-4.5 0C-7.5-10-6-25 0-27C6-25 7.5-10 4.5 0Z" fill="#f783ac" />
      </g>
    </g>
  );
  return (
    <>
      {ear(41, -13, "0s")}
      {ear(79, 13, "-1.8s")}
      <circle cx="60" cy="60" r="47.5" fill="none" stroke="#d6336c" strokeWidth="7" />
      <circle cx="60" cy="60" r="47.5" fill="none" stroke="#f06595" strokeWidth="3.4" />
      <g transform="translate(60 108)">
        <path d="M0 0C-5-8-15-8-14 0C-15 8-5 7 0 0C5-8 15-8 14 0C15 8 5 7 0 0Z" fill="#ffffff" stroke="#d6336c" strokeWidth="1.8" />
        <circle r="3.6" fill="#f06595" stroke="#d6336c" strokeWidth="1.4" />
      </g>
    </>
  );
}

function Laurel() {
  return (
    <>
      <circle cx="60" cy="60" r="46" fill="none" stroke="#d9a521" strokeWidth="2.5" />
      {[1, -1].map((side) =>
        range(9).map((i) => {
          const angle = side * (168 - i * 16);
          const [x, y] = onCircle(angle, 50);
          const lean = angle + (side > 0 ? -90 : 90);
          return (
            <g key={`${side}${i}`} transform={`translate(${x} ${y}) rotate(${lean + side * 28})`}>
              <path d="M0 5C-5 0-4-7 0-11C4-7 5 0 0 5Z" fill={i % 2 ? "#ffd75e" : "#f2bd2c"} stroke="#b8860b" strokeWidth="0.9" />
            </g>
          );
        }),
      )}
      <path d={starPath(60, 110, 6)} fill="#ffe38a" stroke="#b8860b" strokeWidth="1" strokeLinejoin="round" />
    </>
  );
}

function Crown() {
  const id = useId();
  return (
    <>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe68a" />
          <stop offset="1" stopColor="#e5a50a" />
        </linearGradient>
      </defs>
      <circle cx="60" cy="60" r="47" fill="none" stroke={`url(#${id})`} strokeWidth="6" />
      <circle cx="60" cy="60" r="50" fill="none" stroke="#a87400" strokeWidth="0.8" />
      {range(11).map((i) => {
        const [x, y] = onCircle(i * 30 + 30, 47);
        return <circle key={i} cx={x} cy={y} r="2.5" fill={["#ff5d73", "#58c4ff", "#7be495"][i % 3]} stroke="#8a5d00" strokeWidth="0.7" />;
      })}
      <path d="M37 18L31-9L46 3L60-15L74 3L89-9L83 18Q60 11 37 18Z" fill={`url(#${id})`} stroke="#a87400" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M38 13Q60 6 82 13" fill="none" stroke="#a87400" strokeWidth="1" />
      <circle cx="60" cy="1" r="3.6" fill="#ff5d73" stroke="#8a2031" strokeWidth="0.8" />
      <circle cx="45" cy="8" r="2.3" fill="#58c4ff" />
      <circle cx="75" cy="8" r="2.3" fill="#58c4ff" />
      {[[31, -9], [60, -15], [89, -9]].map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="2.8" fill="#fff3c4" stroke="#a87400" strokeWidth="0.9" />
      ))}
    </>
  );
}

const BORDERS = {
  bubbles: Bubbles,
  sprout: Sprout,
  rainbow: Rainbow,
  daisies: Daisies,
  neon: Neon,
  stars: Stars,
  cat: Cat,
  bunny: Bunny,
  laurel: Laurel,
  crown: Crown,
};

export default function Border({ id }) {
  const Art = BORDERS[id];
  if (!Art) return null;
  return (
    <svg className="pf-border" viewBox="0 0 120 120" aria-hidden="true">
      <Art />
    </svg>
  );
}
