// Concept drawings for /future. Nothing shown here has been built yet.

const LUNG = "M-6 -44 C-20 -52 -44 -26 -52 8 C-58 34 -54 52 -40 50 C-26 48 -8 42 -6 24 Z";

/** Lungs with numbered points; `active` is the one being listened to. */
function Lungs({ x, y, scale, active }: { x: number; y: number; scale: number; active: number }) {
  const points = [[-26, -14], [26, -14], [-32, 24], [32, 24]];
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path d="M0 -72 V-40 M0 -40 L-10 -26 M0 -40 L10 -26" fill="none" stroke="#8DB4EA" strokeWidth="7" strokeLinecap="round" />
      <path d={LUNG} fill="#CFE0F8" stroke="#8DB4EA" strokeWidth="3" />
      <path d={LUNG} transform="scale(-1 1)" fill="#CFE0F8" stroke="#8DB4EA" strokeWidth="3" />
      {points.map(([px, py], i) => (
        <g key={i}>
          {i + 1 === active && <circle cx={px} cy={py} r="17" fill="#F2C94C" opacity="0.55" />}
          <circle cx={px} cy={py} r="10" fill={i + 1 === active ? "#1A6AD4" : "#fff"} stroke="#1A6AD4" strokeWidth="2" />
          <text x={px} y={py + 4} textAnchor="middle" fontSize="11" fontWeight="700" fill={i + 1 === active ? "#fff" : "#1A6AD4"}>
            {i + 1}
          </text>
        </g>
      ))}
    </g>
  );
}

// Two breaths: quiet, louder, quiet.
const BREATH = Array.from({ length: 24 }, (_, i) =>
  Math.round(6 + 30 * Math.sin((i / 23) * Math.PI * 2) ** 2 * (0.7 + 0.3 * Math.abs(Math.sin(i * 1.9))))
);

function Breath({ x, y, scale = 1, fill = "#1A6AD4" }: { x: number; y: number; scale?: number; fill?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      {BREATH.map((h, i) => (
        <rect key={i} x={i * 7} y={-h / 2} width="4" height={h} rx="2" fill={fill} />
      ))}
    </g>
  );
}

function Probe({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <circle r="96" fill="url(#probe-body)" />
      <circle r="95" fill="none" stroke="#fff" strokeOpacity="0.35" strokeWidth="2" />
      <circle r="76" fill="#0F4A9C" />
      <circle r="70" fill="url(#probe-face)" />
      <circle r="52" fill="none" stroke="#B9C7D8" strokeWidth="1.5" />
      <circle r="32" fill="none" stroke="#B9C7D8" strokeWidth="1.5" />
      <path d="M-48 -34 A 60 60 0 0 1 -8 -58" fill="none" stroke="#fff" strokeWidth="8" strokeLinecap="round" opacity="0.9" />
      <circle cx="0" cy="-86" r="4.5" fill="#F2C94C" />
    </g>
  );
}

function ArtDefs() {
  return (
    <defs>
      <linearGradient id="probe-body" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#5C9BF0" />
        <stop offset="0.55" stopColor="#1A6AD4" />
        <stop offset="1" stopColor="#0E458F" />
      </linearGradient>
      <radialGradient id="probe-face" cx="0.38" cy="0.32" r="0.8">
        <stop offset="0" stopColor="#FFFFFF" />
        <stop offset="1" stopColor="#D3DDE9" />
      </radialGradient>
      <linearGradient id="phone-body" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#46545F" />
        <stop offset="1" stopColor="#10181D" />
      </linearGradient>
      <linearGradient id="metal" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#F4F7FA" />
        <stop offset="0.5" stopColor="#AEBBC8" />
        <stop offset="1" stopColor="#E3E9EF" />
      </linearGradient>
    </defs>
  );
}

export function HeroArt() {
  return (
    <svg viewBox="0 0 640 580" className="mx-auto w-full max-w-xl" role="img"
      aria-label="Concept drawing: a round blue chest probe joined by a cable to the bottom of a phone. The phone shows which point on the chest to listen to.">
      <ArtDefs />
      <circle cx="330" cy="280" r="262" fill="#2C4F4C" />
      {[150, 128].map((r, i) => (
        <circle key={r} cx="150" cy="270" r={r} fill="none" stroke="#F2C94C" strokeWidth="3" className="probe-wave"
          style={{ animationDelay: `${i * 1.4}s` }} />
      ))}
      <path d="M150 362 C150 560 300 560 370 552 C440 545 459 545 459 512" fill="none" stroke="#0B1512" strokeWidth="15" strokeLinecap="round" opacity="0.35" />
      <path d="M150 360 C150 556 300 556 370 548 C440 541 459 540 459 510" fill="none" stroke="#E8EEF5" strokeWidth="11" strokeLinecap="round" />
      <Probe x={150} y={270} />
      <rect x="447" y="478" width="24" height="16" rx="4" fill="url(#metal)" />
      <rect x="440" y="490" width="38" height="34" rx="9" fill="#E8EEF5" stroke="#B9C7D8" />
      <rect x="336" y="24" width="246" height="462" rx="38" fill="url(#phone-body)" />
      <rect x="347" y="35" width="224" height="440" rx="29" fill="#fff" />
      <circle cx="459" cy="50" r="5" fill="#10181D" />
      <text x="459" y="90" textAnchor="middle" fontSize="19" fontWeight="700" fill="#1F3937">Place it on point 2</text>
      <Lungs x={459} y={196} scale={1.35} active={2} />
      <rect x="365" y="292" width="188" height="84" rx="16" fill="#F5F7FA" />
      <Breath x={377} y={334} />
      <text x="459" y="406" textAnchor="middle" fontSize="16" fontWeight="600" fill="#1F3937">Hold still: 9 seconds</text>
      <rect x="371" y="420" width="176" height="9" rx="4.5" fill="#DCE5F0" />
      <rect x="371" y="420" width="72" height="9" rx="4.5" fill="#1B7F45" />
    </svg>
  );
}

const FRAME = "w-full rounded-2xl bg-[#E4EEFB]";

export function PlugArt() {
  return (
    <svg viewBox="0 0 260 190" className={FRAME} role="img" aria-label="A Type-C plug going into the bottom of a phone">
      <ArtDefs />
      <rect x="62" y="-60" width="136" height="152" rx="22" fill="url(#phone-body)" />
      <rect x="70" y="-60" width="120" height="140" rx="15" fill="#fff" />
      <rect x="118" y="83" width="24" height="6" rx="3" fill="#000" />
      <path d="M100 108 l-9 -9 M160 108 l9 -9" stroke="#1B7F45" strokeWidth="4" strokeLinecap="round" />
      <rect x="117" y="104" width="26" height="22" rx="5" fill="url(#metal)" stroke="#8C9BAA" />
      <rect x="108" y="122" width="44" height="36" rx="10" fill="#1A6AD4" />
      <path d="M130 158 V200" stroke="#1A6AD4" strokeWidth="11" />
      <Breath x={88} y={28} scale={0.5} />
    </svg>
  );
}

export function PlaceArt() {
  return (
    <svg viewBox="0 0 260 190" className={FRAME} role="img" aria-label="Four numbered points on the lungs, with the probe on point two">
      <ArtDefs />
      <Lungs x={112} y={106} scale={1.35} active={2} />
      <path d="M165 100 C224 122 206 164 264 170" fill="none" stroke="#1A6AD4" strokeWidth="7" strokeLinecap="round" />
      <Probe x={147} y={87} scale={0.3} />
    </svg>
  );
}

export function HoldArt() {
  return (
    <svg viewBox="0 0 260 190" className={FRAME} role="img" aria-label="A fifteen second countdown above a breathing sound wave">
      <circle cx="130" cy="70" r="44" fill="#fff" stroke="#C3D5EE" strokeWidth="9" />
      <circle cx="130" cy="70" r="44" fill="none" stroke="#1B7F45" strokeWidth="9" strokeLinecap="round" strokeDasharray="166 277" transform="rotate(-90 130 70)" />
      <text x="130" y="82" textAnchor="middle" fontSize="34" fontWeight="700" fill="#1F3937">15</text>
      <Breath x={47} y={152} />
    </svg>
  );
}

export function AnswerArt() {
  return (
    <svg viewBox="0 0 260 190" className={FRAME} role="img" aria-label="A phone message saying: see a health worker today">
      <ArtDefs />
      <rect x="54" y="18" width="152" height="220" rx="24" fill="url(#phone-body)" />
      <rect x="62" y="26" width="136" height="210" rx="17" fill="#fff" />
      <rect x="74" y="44" width="112" height="98" rx="12" fill="#FDF3D0" />
      <circle cx="130" cy="66" r="12" fill="#F2C94C" />
      <path d="M130 60 v7 M130 71.5 v.5" stroke="#1F3937" strokeWidth="3.5" strokeLinecap="round" />
      <text x="130" y="101" textAnchor="middle" fontSize="13" fontWeight="700" fill="#1F3937">See a health</text>
      <text x="130" y="118" textAnchor="middle" fontSize="13" fontWeight="700" fill="#1F3937">worker today</text>
      <rect x="74" y="152" width="112" height="24" rx="8" fill="#1A6AD4" />
      <path d="M124 158 l13 6 l-13 6 z" fill="#fff" />
    </svg>
  );
}

/** The probe taken apart, seen from the side. Numbers match the list beside it. */
export function InsideArt() {
  const label = (n: number, x: number) => (
    <g key={n}>
      <path d={`M${x} 252 V282`} stroke="#8DB4EA" strokeWidth="2" />
      <circle cx={x} cy="300" r="18" fill="#1A6AD4" />
      <text x={x} y="306" textAnchor="middle" fontSize="17" fontWeight="700" fill="#fff">{n}</text>
    </g>
  );
  return (
    <svg viewBox="0 0 640 340" className="w-full" role="img"
      aria-label="Concept drawing of the probe taken apart: soft cover, chest piece, microphone, sound chip and Type-C cable">
      <ArtDefs />
      <path d="M40 140 H600" stroke="#B9CDE8" strokeWidth="2" strokeDasharray="5 7" />
      <ellipse cx="84" cy="140" rx="40" ry="104" fill="#5C9BF0" />
      <ellipse cx="74" cy="140" rx="34" ry="92" fill="#CFE0F8" />
      <ellipse cx="216" cy="140" rx="36" ry="94" fill="#8C9BAA" />
      <ellipse cx="202" cy="140" rx="36" ry="94" fill="url(#metal)" stroke="#A3B1BF" />
      <ellipse cx="202" cy="140" rx="24" ry="66" fill="none" stroke="#8C9BAA" strokeWidth="2" />
      <ellipse cx="202" cy="140" rx="8" ry="22" fill="#46545F" />
      <ellipse cx="324" cy="140" rx="28" ry="74" fill="#1B7F45" />
      <rect x="298" y="114" width="40" height="52" rx="8" fill="url(#metal)" stroke="#6B7A88" />
      <circle cx="318" cy="140" r="7" fill="#1F3937" />
      <ellipse cx="438" cy="140" rx="28" ry="74" fill="#1F3937" />
      {[112, 126, 140, 154, 168].map((y) => (
        <path key={y} d={`M408 ${y} H466`} stroke="#F2C94C" strokeWidth="3" />
      ))}
      <rect x="417" y="106" width="40" height="68" rx="5" fill="#0B1512" />
      <path d="M466 140 C500 140 500 210 536 210 C566 210 566 140 566 122" fill="none" stroke="#1A6AD4" strokeWidth="11" strokeLinecap="round" />
      <rect x="546" y="84" width="40" height="42" rx="10" fill="#1A6AD4" />
      <rect x="554" y="64" width="24" height="22" rx="5" fill="url(#metal)" stroke="#8C9BAA" />
      {[84, 206, 324, 438, 566].map((x, i) => label(i + 1, x))}
    </svg>
  );
}
