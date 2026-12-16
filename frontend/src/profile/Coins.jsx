// A gold coin and a number
export default function Coins({ amount, large }) {
  return (
    <span className={`coins${large ? " large" : ""}`}>
      <svg viewBox="0 0 24 24" width={large ? 22 : 16} height={large ? 22 : 16} aria-hidden="true">
        <circle cx="12" cy="12" r="10.5" fill="#f2b21b" stroke="#b57d00" strokeWidth="1.5" />
        <circle cx="12" cy="12" r="7.2" fill="#ffd35c" />
        <path d="M12 7.2l1.5 3.2 3.5.4-2.6 2.4.7 3.4-3.1-1.7-3.1 1.7.7-3.4L7 10.8l3.5-.4z" fill="#b57d00" />
      </svg>
      {amount} {large && (amount === 1 ? "coin" : "coins")}
      {!large && <span className="sr-only"> coins</span>}
    </span>
  );
}
