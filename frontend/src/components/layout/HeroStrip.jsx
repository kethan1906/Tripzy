/** Landing-page illustration: a dashed route between three stops, drawn in the app's own pin and ticket shapes. */
export default function HeroStrip() {
  const ink = '#16213e'
  return (
    <svg viewBox="0 0 520 330" className="block w-full" role="img" aria-label="A dashed route joining three map pins, with a ticket and a small cab">
      <rect width="520" height="330" fill="#cfe3f6" />
      <path d="M0 210c70-50 120-10 190-30s120-70 200-50 90 30 130 10v190H0z" fill="#bfe3cd" stroke={ink} strokeWidth="4" />
      <path d="M0 285c90-30 160 14 260-6s170-40 260-14v65H0z" fill="#ffe08a" stroke={ink} strokeWidth="4" />
      <circle cx="330" cy="62" r="28" fill="#ffcb3d" stroke={ink} strokeWidth="4" />
      <path d="M70 252c60 10 70-70 140-66s80 60 140 30 50-80 92-90" fill="none" stroke={ink} strokeWidth="5" strokeDasharray="4 13" strokeLinecap="round" />
      {[[70, 240, '#fffdf6', '1'], [214, 172, '#ffcb3d', '2'], [442, 112, '#fffdf6', '3']].map(([x, y, fill, n]) => (
        <g key={n} transform={`translate(${x} ${y})`}>
          <path d="M0 14C-22-14-28-26-28-38a28 28 0 0 1 56 0c0 12-6 24-28 52z" fill={fill} stroke={ink} strokeWidth="4" />
          <text y="-30" textAnchor="middle" fontFamily="'Bowlby One', sans-serif" fontSize="21" fill={ink}>{n}</text>
        </g>
      ))}
      <g transform="translate(286 226)" stroke={ink} strokeWidth="4">
        <path d="M0 24h84v-14c0-5-3-8-8-8H62L52-14H22L12 2H6C2 2 0 5 0 9z" fill="#fffdf6" />
        <path d="M20 2l8-11h20l8 11z" fill="#dbe7ff" strokeWidth="3" />
        <circle cx="20" cy="25" r="9" fill={ink} /><circle cx="64" cy="25" r="9" fill={ink} />
      </g>
      <g transform="translate(34 28) rotate(-5)">
        <rect width="168" height="74" rx="8" fill="#fffdf6" stroke={ink} strokeWidth="4" />
        <path d="M118 0v74" stroke={ink} strokeWidth="4" strokeDasharray="7 7" />
        <text x="16" y="33" fontFamily="'Bowlby One', sans-serif" fontSize="17" fill={ink}>DAY 1</text>
        <text x="16" y="56" fontFamily="'Atkinson Hyperlegible', sans-serif" fontSize="15" fill={ink}>3 stops</text>
        <text x="143" y="46" textAnchor="middle" fontFamily="'Bowlby One', sans-serif" fontSize="22" fill="#2f6feb">09</text>
      </g>
    </svg>
  )
}
