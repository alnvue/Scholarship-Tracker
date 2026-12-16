// Helpers for the drawings in Banners.jsx and Borders.jsx

// The same "random" numbers every time, so a drawing never changes between visits
export function seeded(seed) {
  let n = seed;
  return () => {
    n = (n * 16807) % 2147483647;
    return n / 2147483647;
  };
}

export const range = (count) => Array.from({ length: count }, (_, i) => i);

// A point on a circle. 0 degrees is the top, going clockwise.
export function onCircle(degrees, radius, cx = 60, cy = 60) {
  const a = ((degrees - 90) * Math.PI) / 180;
  return [cx + radius * Math.cos(a), cy + radius * Math.sin(a)];
}

export function starPath(cx, cy, r, points = 5, inner = 0.45) {
  return (
    range(points * 2)
      .map((i) => {
        const [x, y] = onCircle((i * 180) / points, i % 2 ? r * inner : r, cx, cy);
        return `${i ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)}`;
      })
      .join("") + "Z"
  );
}
