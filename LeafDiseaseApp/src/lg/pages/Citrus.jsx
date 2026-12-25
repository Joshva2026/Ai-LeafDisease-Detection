// A botanical plate built from repeated leaf shapes and curved secondary veins.
const leaves = [
  [305,246,-111,.91],[302,243,-53,.96],[310,243,-12,.83],
  [211,310,-168,.98],[208,309,-120,1.02],[211,307,-70,.68],
  [126,395,157,.86],[138,383,68,.95],[130,394,24,.82],
  [377,142,-150,.64],[379,137,-88,.66],[378,138,5,.67],
  [352,186,-44,.84],[260,272,82,.79],[317,236,38,1.01]
];

export default function Citrus() {
  return (
    <svg viewBox="0 0 500 480" aria-hidden="true" className="citrus">
      <defs>
        <linearGradient id="blade" x2="0.25" y2="1">
          <stop stopColor="#d6e78a"/><stop offset=".52" stopColor="#87b75f"/><stop offset="1" stopColor="#256643"/>
        </linearGradient>
        <radialGradient id="rind" cx=".32" cy=".23" r=".8">
          <stop stopColor="#ffea8c"/><stop offset=".59" stopColor="#ffb337"/><stop offset="1" stopColor="#ce611c"/>
        </radialGradient>
        <pattern id="pore" width="9" height="7" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r=".85" fill="#a44612"/><circle cx="6" cy="5" r=".7" fill="white"/>
        </pattern>
        <g id="bladePair">
          <path fill="url(#blade)" d="M0 0 Q55 -81 175 -12 Q74 61 0 0"/>
          <path fill="#154f36" opacity=".48" d="M0 0 Q80 -17 175 -12 Q74 61 0 0"/>
          <g fill="none" stroke="#eeefac" strokeWidth=".95">
            <path d="M0 0 Q80 -17 175 -12"/>
            {Array.from({length:10},(_,i)=>(
              <path key={i} opacity=".56" transform={`translate(${12+i*13} ${-2-i*2+i*i*.09}) scale(1 ${.22+.69*Math.sin(i*.33)})`}
                d="M0 0 Q6 -14 27 -22 M0 0 Q10 20 29 29"/>
            ))}
          </g>
        </g>
        <g id="orange">
          <circle r="76" fill="url(#rind)"/><circle r="76" fill="url(#pore)" opacity=".38"/>
          <path fill="#416839" d="M-10 -65l-16 -7 17 1 6 -8 1 9 19 4 -17 2 -9 10z"/>
        </g>
      </defs>
      <circle cx="252" cy="255" r="190" stroke="#f2dd9b" strokeOpacity=".4" fill="none"/>
      <circle cx="252" cy="255" r="199" stroke="#f2dd9b" strokeDasharray="1 8" fill="none"/>
      <path d="M30 510 Q115 371 222 301 T405 84 M206 313 Q187 238 159 218 M305 241 Q337 236 343 259" fill="none" stroke="#c6b37a" strokeWidth="6"/>
      {leaves.map(([x,y,a,s],i)=><use key={i} href="#bladePair" transform={`translate(${x} ${y}) rotate(${a}) scale(${s})`} opacity={i % 3 === 0 ? 0.78 : 1}/>)}
      <use href="#orange" transform="translate(160 280) scale(.78)"/>
      <use href="#orange" transform="translate(342 334) scale(1.12)"/>
      <use href="#bladePair" transform="translate(217 301) rotate(9) scale(.85)"/>
      <use href="#bladePair" transform="translate(308 243) rotate(-1) scale(.91)"/>
    </svg>
  );
}
