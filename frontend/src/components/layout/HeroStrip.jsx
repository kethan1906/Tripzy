/** Landing-page illustration: a coast at dusk with a dashed route between three stops. Purely decorative. */
export default function HeroStrip() {
  return (
    <svg viewBox="0 0 1440 640" preserveAspectRatio="xMidYMax slice" className="hero-art" aria-hidden="true">
      <defs>
        <linearGradient id="sky" x2="0" y2="1"><stop stopColor="#c3e0e6" /><stop offset=".5" stopColor="#f7e3cd" /><stop offset=".72" stopColor="#ffc296" /></linearGradient>
        <linearGradient id="sea" x2="0" y2="1"><stop stopColor="#f2a585" /><stop offset=".3" stopColor="#5f9ca6" /><stop offset="1" stopColor="#1f6675" /></linearGradient>
      </defs>
      <rect width="1440" height="640" fill="url(#sky)" />
      <circle cx="1010" cy="338" r="62" fill="#fff3da" />
      <path d="M560 402l110-52 78 30 128-92 96 66 74-34 130 70 108-88 156 98v60H560z" fill="#d99c94" />
      <path d="M760 410l128-44 92 22 122-62 150 58 188-86v122H760z" fill="#a8707d" />
      <rect y="402" width="1440" height="238" fill="url(#sea)" />
      <g stroke="#ffe3bd" strokeWidth="3" strokeLinecap="round" opacity=".8"><path d="M958 420h104M980 436h60M944 454h84M992 474h52M968 496h36" /></g>
      <path d="M1440 372c-92 8-128 52-206 62s-96 44-178 58-104 60-196 82-112 40-140 66h720z" fill="#2c5b56" />
      <path d="M1440 470c-120 6-170 44-262 60s-150 58-236 110h498z" fill="#17413f" />
      <path d="M0 520c130-24 250 6 356 34s210 44 330 86H0z" fill="#17413f" />
      <path d="M150 556c150-46 330 44 520 8s230-96 372-90 150-46 262-72" fill="none" stroke="#fff" strokeWidth="4" strokeDasharray="3 13" strokeLinecap="round" />
      {[[150, 552, '#fff', '#0f3640', 1], [742, 540, '#fff', '#0f3640', 2], [1304, 398, '#bf3f26', '#fff', 3]].map(([x, y, fill, text, n]) => (
        <g key={n} transform={`translate(${x} ${y})`}>
          <path d="M0 6C-17-14-22-24-22-34a22 22 0 0 1 44 0c0 10-5 20-22 40z" fill={fill} />
          <text y="-27" textAnchor="middle" fontFamily="'Bricolage Grotesque Variable', sans-serif" fontWeight="700" fontSize="20" fill={text}>{n}</text>
        </g>
      ))}
      <g transform="translate(560 470)"><path d="M0 0h54l-9 13H11z" fill="#0f3640" /><path d="M26-3V-44L52-3zM22-3V-34L4-3z" fill="#fff" /></g>
    </svg>
  )
}
