import { useId } from "react";
import { range, seeded, starPath } from "./art.js";

// Profile banners from the shop, drawn 1200 x 240. The ids match ITEMS in shop_db.py.

function Sky({ stops }) {
  const id = useId();
  return (
    <>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          {stops.map(([offset, color]) => (
            <stop key={offset} offset={offset} stopColor={color} />
          ))}
        </linearGradient>
      </defs>
      <rect width="1200" height="240" fill={`url(#${id})`} />
    </>
  );
}

function StarField({ seed, count, height = 240 }) {
  const r = seeded(seed);
  return range(count).map((i) => (
    <circle key={i} className={i % 5 === 0 ? "art-twinkle" : undefined} style={{ animationDelay: `${-i * 0.3}s` }} cx={r() * 1200} cy={r() * height} r={0.7 + r() * 1.6} fill="#ffffff" fillOpacity={0.5 + r() * 0.5} />
  ));
}

function Clouds() {
  const cloud = (x, y, s, o) => (
    <g key={`${x}${y}`} className="art-drift" style={{ animationDelay: `${-x / 40}s` }}>
      <g transform={`translate(${x} ${y}) scale(${s})`} fill="#ffffff" fillOpacity={o}>
        <circle cx="0" cy="0" r="30" />
        <circle cx="36" cy="-16" r="38" />
        <circle cx="80" cy="-6" r="32" />
        <circle cx="112" cy="4" r="22" />
        <rect x="-30" y="0" width="164" height="28" rx="14" />
      </g>
    </g>
  );
  return (
    <>
      <Sky stops={[[0, "#a7c8ff"], [0.6, "#d9ccff"], [1, "#ffd6e8"]]} />
      {cloud(520, 60, 0.6, 0.55)}
      {cloud(900, 130, 0.7, 0.6)}
      {cloud(60, 110, 1, 0.9)}
      {cloud(330, 170, 1.2, 0.95)}
      {cloud(690, 120, 1.1, 0.9)}
      {cloud(1000, 190, 1.3, 1)}
      {cloud(-40, 225, 1.3, 1)}
      {cloud(640, 235, 1.4, 1)}
    </>
  );
}

function Sunset() {
  return (
    <>
      <Sky stops={[[0, "#5b3f8c"], [0.45, "#e8647c"], [0.8, "#ffb25e"], [1, "#ffe08a"]]} />
      <circle cx="820" cy="140" r="78" fill="#fff0b8" fillOpacity="0.25" />
      <circle cx="820" cy="140" r="54" fill="#fff0b8" />
      <path d="M0 165Q150 110 320 155T640 150T960 160T1200 130V240H0Z" fill="#b34d72" />
      <path d="M0 195Q200 140 420 185T820 180T1200 170V240H0Z" fill="#813a67" />
      <path d="M0 220Q260 175 560 215T1200 205V240H0Z" fill="#4e2a53" />
      <g fill="none" stroke="#4e2a53" strokeWidth="3" strokeLinecap="round">
        <path d="M430 70q9-9 16 0q8-9 16 0M480 92q7-7 12 0q6-7 12 0M395 100q6-6 11 0q5-6 11 0" />
      </g>
    </>
  );
}

function Waves() {
  const wave = (y, color, speed) => (
    <path
      key={y}
      className="art-wave"
      style={{ animationDuration: `${speed}s` }}
      d={`M-200 ${y}${range(9).map(() => "q50-26 100 0t100 0").join("")}V240H-200Z`}
      fill={color}
    />
  );
  return (
    <>
      <Sky stops={[[0, "#bdeeff"], [1, "#e9fbff"]]} />
      <circle cx="190" cy="62" r="34" fill="#ffe27a" />
      <g transform="translate(850 84)">
        <path d="M-6 0V-62L38-4Z" fill="#ffffff" stroke="#d8e6ee" strokeWidth="2" />
        <path d="M-12 0V-50L-40-4Z" fill="#ffd1dc" />
        <path d="M-50 4H46L30 26H-34Z" fill="#e8647c" />
      </g>
      {wave(112, "#7fd6e8", 14)}
      {wave(146, "#48b4d6", 11)}
      {wave(180, "#2689bd", 9)}
      {wave(212, "#176597", 7)}
    </>
  );
}

function Confetti() {
  const r = seeded(77);
  const colors = ["#ffd43b", "#ff8787", "#74c0fc", "#8ce99a", "#e599f7"];
  const cap = (x, y, s, turn) => (
    <g key={x} transform={`translate(${x} ${y}) rotate(${turn}) scale(${s})`}>
      <path d="M-26 6V24Q0 38 26 24V6Z" fill="#20264d" />
      <path d="M0-20L56 2L0 24L-56 2Z" fill="#303a73" stroke="#ffffff" strokeOpacity="0.15" strokeWidth="2" />
      <path d="M0 2L40 10V34" fill="none" stroke="#ffd43b" strokeWidth="3" />
      <path d="M40 32l-6 16h12z" fill="#ffd43b" />
      <circle cx="0" cy="2" r="3.5" fill="#ffd43b" />
    </g>
  );
  return (
    <>
      <Sky stops={[[0, "#3f51b5"], [1, "#7c6fe0"]]} />
      {range(110).map((i) => {
        const x = r() * 1200;
        const y = r() * 240;
        const turn = r() * 360;
        const color = colors[i % 5];
        return i % 3 ? (
          <rect key={i} x={x} y={y} width="11" height="5" rx="1.5" fill={color} transform={`rotate(${turn} ${x} ${y})`} />
        ) : (
          <circle key={i} cx={x} cy={y} r="3.4" fill={color} />
        );
      })}
      {cap(210, 80, 1, -14)}
      {cap(560, 150, 1.25, 10)}
      {cap(930, 78, 1.1, 18)}
      {cap(1110, 172, 0.8, -20)}
      {cap(380, 190, 0.7, 22)}
    </>
  );
}

function Campus() {
  const r = seeded(9);
  const building = (x, w, h, color) => (
    <g key={x}>
      <rect x={x} y={240 - h} width={w} height={h} fill={color} />
      {range(Math.floor((w - 10) / 22)).flatMap((c) =>
        range(Math.floor((h - 16) / 26)).map((row) => (
          <rect key={`${c}-${row}`} x={x + 12 + c * 22} y={252 - h + row * 26} width="10" height="14" rx="1.5" fill={r() > 0.45 ? "#ffdf8a" : "#33407a"} />
        )),
      )}
    </g>
  );
  return (
    <>
      <Sky stops={[[0, "#0f1638"], [0.7, "#2b2f6b"], [1, "#5a4a8f"]]} />
      <StarField seed={31} count={90} height={150} />
      <path d="M1010 28A30 30 0 1 1 981 66A25 25 0 0 0 1010 28Z" fill="#fdf3c8" />
      {building(40, 150, 90, "#1c2454")}
      {building(210, 110, 120, "#222b60")}
      {building(740, 140, 110, "#222b60")}
      {building(900, 180, 84, "#1c2454")}
      {building(1090, 110, 124, "#222b60")}
      <path d="M470 100H590L530 62Z" fill="#141b42" />
      {building(390, 280, 92, "#182050")}
      <rect x="505" y="76" width="50" height="164" fill="#26306b" />
      <path d="M500 78L530 30L560 78Z" fill="#141b42" />
      <circle cx="530" cy="104" r="16" fill="#ffefb8" />
      <path d="M530 104V94M530 104L537 108" stroke="#26306b" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M0 232Q300 220 600 230T1200 226V240H0Z" fill="#0d1330" />
      {[345, 705, 1060].map((x) => (
        <g key={x} fill="#10183b">
          <circle cx={x} cy="196" r="20" />
          <circle cx={x + 14} cy="208" r="16" />
          <circle cx={x - 14} cy="208" r="16" />
          <rect x={x - 3} y="212" width="6" height="24" />
        </g>
      ))}
    </>
  );
}

function Blossom() {
  const r = seeded(2024);
  const flower = (x, y, s, i) => (
    <g key={i} transform={`translate(${x} ${y}) scale(${s}) rotate(${i * 37})`}>
      {range(5).map((p) => (
        <ellipse key={p} cx="0" cy="-8" rx="6" ry="8.5" fill={i % 3 ? "#ffc2d9" : "#ffe1ec"} stroke="#f39dbd" strokeWidth="0.7" transform={`rotate(${p * 72})`} />
      ))}
      <circle r="3.2" fill="#e8587f" />
    </g>
  );
  const spots = [[40, 60], [95, 78], [150, 60], [190, 92], [240, 70], [285, 100], [330, 78], [385, 112], [430, 96], [120, 112], [215, 124], [305, 136], [1180, 40], [1130, 62], [1080, 48], [1030, 76], [985, 60], [940, 88], [1100, 96], [1010, 108]];
  return (
    <>
      <Sky stops={[[0, "#ffe9f1"], [1, "#ffd0e0"]]} />
      <circle cx="680" cy="110" r="70" fill="#ffffff" fillOpacity="0.55" />
      <g fill="none" stroke="#7a4a4a" strokeLinecap="round">
        <path d="M-10 70Q160 60 300 96T450 104" strokeWidth="9" />
        <path d="M110 76Q160 110 220 122M260 90Q300 120 318 138" strokeWidth="5" />
        <path d="M1210 46Q1090 52 1000 76T930 92" strokeWidth="8" />
        <path d="M1110 56Q1100 84 1096 98M1030 70Q1016 94 1008 110" strokeWidth="4" />
      </g>
      {spots.flatMap(([x, y], i) => [flower(x, y, 1.25, i), flower(x + 18, y + 12 - (i % 3) * 14, 0.85, i + 40)])}
      {range(26).map((i) => {
        const x = r() * 1200;
        const y = 110 + r() * 130;
        return <ellipse key={i} className="art-bob" style={{ animationDelay: `${-i * 0.35}s` }} cx={x} cy={y} rx="6" ry="3.4" fill="#ff9fc0" fillOpacity="0.8" transform={`rotate(${r() * 180} ${x} ${y})`} />;
      })}
    </>
  );
}

const FLOWER = ["..o..", ".ooo.", "ooyoo", ".ooo.", "..g..", ".gg..", "..gg.", "..g.."];

function Pixels() {
  const S = 10;
  const r = seeded(505);
  const colors = ["#ff6b8b", "#ffd166", "#b892ff", "#ff9f6b", "#6bc7ff"];
  const px = (x, y, fill, key) => <rect key={key} x={x * S} y={y * S} width={S} height={S} fill={fill} />;
  const sprite = (rows, left, top, map, key) =>
    rows.flatMap((row, y) => [...row].map((c, x) => (map[c] ? px(left + x, top + y, map[c], `${key}-${x}-${y}`) : null)));
  const cloud = ["..www...", ".wwwwww.", "wwwwwwww"];
  return (
    <>
      <g shapeRendering="crispEdges">
        <rect width="1200" height="240" fill="#8fdcff" />
        <rect y="100" width="1200" height="60" fill="#b6ebff" />
        {sprite([".yyy.", "yyyyy", "yyyyy", "yyyyy", ".yyy."], 106, 2, { y: "#ffe45c" }, "sun")}
        {[[8, 3], [36, 6], [64, 2], [88, 7]].map(([x, y], i) => sprite(cloud, x, y, { w: "#ffffff" }, `c${i}`))}
        <rect y="210" width="1200" height="30" fill="#5cb85c" />
        <rect y="230" width="1200" height="10" fill="#8a5a3b" />
        {range(120).map((x) => (r() > 0.5 ? px(x, 20, "#5cb85c", `g${x}`) : null))}
        {range(15).map((i) => sprite(FLOWER, 2 + i * 8, 13, { o: colors[i % 5], y: "#fff3b0", g: "#2f8f46" }, `f${i}`))}
      </g>
    </>
  );
}

function Aurora() {
  const id = useId();
  const ribbon = (d, from, to, i) => (
    <g key={i} className="art-glow" style={{ animationDelay: `${-i * 2}s` }}>
      <defs>
        <linearGradient id={`${id}${i}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={from} stopOpacity="0" />
          <stop offset="0.6" stopColor={from} stopOpacity="0.55" />
          <stop offset="1" stopColor={to} stopOpacity="0.05" />
        </linearGradient>
      </defs>
      <path d={d} fill={`url(#${id}${i})`} />
    </g>
  );
  return (
    <>
      <Sky stops={[[0, "#061226"], [1, "#12324a"]]} />
      <StarField seed={88} count={110} height={180} />
      {ribbon("M0 20Q200-30 420 30T860 10T1200 40V150Q1000 110 820 150T400 150T0 130Z", "#4dffb8", "#1bb5a0", 0)}
      {ribbon("M0 60Q260 0 520 60T1000 40T1200 70V180Q960 140 700 180T240 170T0 180Z", "#7a8bff", "#3b4fc4", 1)}
      {ribbon("M0 40Q240-20 480 30T900 14T1200 30V120Q940 84 700 128T260 104T0 120Z", "#e58bff", "#7a3fb8", 2)}
      <path d="M0 200L120 150L230 195L360 140L500 200L640 155L780 200L930 138L1060 190L1200 150V240H0Z" fill="#0b2236" />
      <path d="M360 140L385 152L362 160L340 150ZM930 138L956 150L930 160L906 149ZM120 150L140 160L118 166L102 158Z" fill="#d9f2ff" fillOpacity="0.85" />
      {range(40).map((i) => {
        const x = i * 31 + (i % 3) * 6;
        const h = 26 + ((i * 7) % 5) * 6;
        return <path key={i} d={`M${x} 240l14-${h}l14 ${h}z`} fill="#06131f" />;
      })}
    </>
  );
}

function Bookshelf() {
  const r = seeded(321);
  const colors = ["#c8553d", "#f28f3b", "#588b8b", "#ffd5c2", "#7a5ea8", "#e0a458", "#4f6d7a", "#b56576"];
  const shelf = (from, to, floor, max, key) => {
    const books = [];
    let x = from;
    let i = 0;
    while (x < to - 14) {
      const w = 13 + Math.floor(r() * 15);
      if (x + w > to) break;
      const h = max - 8 - r() * 26;
      const color = colors[Math.floor(r() * colors.length)];
      books.push(
        <g key={`${key}${i++}`}>
          <rect x={x} y={floor - h} width={w} height={h} rx="2" fill={color} />
          <rect x={x + 3} y={floor - h + 9} width={w - 6} height="3" fill="#ffffff" fillOpacity="0.5" />
          <rect x={x + 3} y={floor - 14} width={w - 6} height="3" fill="#000000" fillOpacity="0.18" />
        </g>,
      );
      x += w + 1.5;
    }
    return books;
  };
  return (
    <>
      <rect width="1200" height="240" fill="#6b4530" />
      <rect y="0" width="1200" height="108" fill="#4f3122" />
      <rect y="122" width="1200" height="104" fill="#4f3122" />
      {shelf(20, 300, 108, 96, "a")}
      {shelf(430, 780, 108, 96, "b")}
      {shelf(905, 1180, 108, 96, "c")}
      {shelf(20, 480, 226, 92, "d")}
      {shelf(760, 1010, 226, 92, "e")}
      {shelf(1110, 1185, 226, 92, "f")}
      <rect y="108" width="1200" height="14" fill="#8d5f44" />
      <rect y="226" width="1200" height="14" fill="#8d5f44" />
      {/* plant */}
      <g transform="translate(365 108)">
        <path d="M0-30Q-40-46-44-76Q-10-74 0-30Q-8-78 14-92Q28-60 0-30Q30-62 54-58Q42-32 0-30Z" fill="#6fae75" stroke="#3f7a49" strokeWidth="2" />
        <path d="M-22-32H22L16 0H-16Z" fill="#e8956b" />
        <rect x="-26" y="-36" width="52" height="9" rx="3" fill="#f2a981" />
      </g>
      {/* sleeping cat */}
      <g transform="translate(620 226)">
        <ellipse cx="0" cy="-27" rx="78" ry="28" fill="#f2b26b" />
        <path d="M66-28Q104-34 92-8Q84 4 40-2Q80-10 66-28Z" fill="#e69a4c" />
        <path d="M-18-54q6 12 2 22M4-55q6 12 2 24M26-52q5 11 1 21" stroke="#d98a3d" strokeWidth="6" strokeLinecap="round" fill="none" />
        <circle cx="-62" cy="-32" r="27" fill="#f2b26b" />
        <path d="M-84-46L-86-70L-66-58ZM-42-48L-38-70L-58-58Z" fill="#f2b26b" stroke="#e69a4c" strokeWidth="2" strokeLinejoin="round" />
        <path d="M-77-32q6 6 12 0M-58-32q6 6 12 0" stroke="#5a3a22" strokeWidth="2.6" fill="none" strokeLinecap="round" />
        <path d="M-64-25h5l-2.5 3z" fill="#e0607e" />
        <g className="art-bob" fill="#fff3e0" fontFamily="Arial, sans-serif" fontWeight="700">
          <text x="-36" y="-64" fontSize="18">z</text>
          <text x="-22" y="-78" fontSize="13">z</text>
        </g>
      </g>
      {/* mug */}
      <g transform="translate(838 108)">
        <path d="M20-34q20 0 18 14t-22 10" fill="none" stroke="#8fc1d4" strokeWidth="6" />
        <rect x="-24" y="-44" width="46" height="44" rx="7" fill="#a9d6e5" />
        <path d={starPath(-1, -21, 9)} fill="#ffffff" />
        <path className="art-bob" d="M-10-52q-6-9 0-17t0-15M6-52q-6-9 0-17t0-15" fill="none" stroke="#ffffff" strokeOpacity="0.55" strokeWidth="3" strokeLinecap="round" />
      </g>
      {/* globe */}
      <g transform="translate(1060 226)">
        <path d="M-20 0H20M0 0V-14" stroke="#e0a458" strokeWidth="7" strokeLinecap="round" />
        <circle cy="-46" r="30" fill="#5aa9d6" />
        <path d="M-22-60q14-12 24-4t-6 14t-14 6ZM6-40q14-6 18 2t-10 14t-12-6Z" fill="#8ccf8a" />
      </g>
    </>
  );
}

function Space() {
  return (
    <>
      <Sky stops={[[0, "#120c2e"], [0.6, "#2a1b5c"], [1, "#4b2a7a"]]} />
      <StarField seed={55} count={150} />
      <circle cx="1030" cy="90" r="56" fill="#f2a65a" />
      <path d="M978 70Q1030 92 1084 72M975 98Q1030 122 1085 100" stroke="#d98840" strokeWidth="8" fill="none" strokeLinecap="round" />
      <ellipse cx="1030" cy="92" rx="100" ry="18" fill="none" stroke="#ffe0b5" strokeWidth="7" transform="rotate(-14 1030 92)" strokeDasharray="235 80" strokeDashoffset="-168" />
      <circle cx="180" cy="196" r="70" fill="#5cc8c0" />
      <circle cx="158" cy="172" r="13" fill="#48aaa4" />
      <circle cx="206" cy="190" r="9" fill="#48aaa4" />
      <circle cx="180" cy="150" r="6" fill="#48aaa4" />
      <circle cx="760" cy="196" r="22" fill="#ff8fb1" />
      <circle cx="408" cy="56" r="14" fill="#a9b8ff" />
      <g className="art-bob">
        <g transform="translate(560 112) rotate(58)">
          <path d="M-12 46Q0 92 12 46Z" fill="#ffd43b" />
          <path d="M-7 46Q0 72 7 46Z" fill="#ff7b54" />
          <path d="M-24 20L-44 50L-18 42ZM24 20L44 50L18 42Z" fill="#e8647c" />
          <path d="M0-62Q30-30 22 46H-22Q-30-30 0-62Z" fill="#f4f6ff" />
          <path d="M0-62Q15-46 20-26H-20Q-15-46 0-62Z" fill="#e8647c" />
          <circle cy="-4" r="12" fill="#6fc3ff" stroke="#8892c9" strokeWidth="4" />
        </g>
      </g>
      <path className="art-twinkle" d={starPath(330, 120, 12, 4, 0.28)} fill="#fff3b0" />
      <path className="art-twinkle" d={starPath(880, 46, 10, 4, 0.28)} fill="#fff3b0" />
      <path className="art-twinkle" d={starPath(690, 70, 8, 4, 0.28)} fill="#ffffff" />
    </>
  );
}

const BANNERS = {
  clouds: Clouds,
  sunset: Sunset,
  waves: Waves,
  confetti: Confetti,
  campus: Campus,
  blossom: Blossom,
  pixels: Pixels,
  aurora: Aurora,
  bookshelf: Bookshelf,
  space: Space,
};

// Shows a plain banner in the theme color when nothing is worn
export default function Banner({ id, children }) {
  const Art = BANNERS[id];
  return (
    <div className={`pf-banner${Art ? "" : " plain"}`}>
      {Art && (
        <svg viewBox="0 0 1200 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <Art />
        </svg>
      )}
      {children}
    </div>
  );
}
