import type { ReactNode } from "react";

const INK = "#3a0a22", TEAL = "#00736e", SUN = "#ffc928", ROSE = "#e83f6f", MINT = "#9fe0d6", PINK = "#f9a9ba", BLUSH = "#ffe3e8";

/** Two eyes and a smile, with the middle of the face at x, y. */
const face = (x: number, y: number, colour = INK) => (
  <g fill={colour} stroke={colour} strokeWidth="2.4" strokeLinecap="round">
    <circle cx={x - 6} cy={y - 2} r="1.6" />
    <circle cx={x + 6} cy={y - 2} r="1.6" />
    <path d={`M${x - 4.5} ${y + 4}q4.5 4.5 9 0`} fill="none" />
  </g>
);

/** Background colour, then the drawing on it. lib/avatar.ts says how many there are. */
const FACES: [string, ReactNode][] = [
  [SUN, <g key="capsule" transform="rotate(-24 32 32)"><rect x="19" y="9" width="26" height="46" rx="13" fill="#fff" /><path d="M19 32V22a13 13 0 0 1 26 0v10z" fill={ROSE} />{face(32, 41)}</g>],
  [TEAL, <g key="tablet"><circle cx="32" cy="32" r="20" fill="#fff" /><path d="M32 13v10" stroke={MINT} strokeWidth="4" strokeLinecap="round" />{face(32, 34)}</g>],
  [PINK, <g key="bottle"><rect x="23" y="9" width="18" height="10" rx="3" fill={INK} /><rect x="17" y="18" width="30" height="37" rx="8" fill={TEAL} /><rect x="17" y="27" width="30" height="19" fill="#fff" />{face(32, 36)}</g>],
  [MINT, <g key="tube"><path d="M18 10h28l-4 35H22z" fill={ROSE} /><rect x="16" y="7" width="32" height="6" rx="2" fill={INK} /><rect x="25" y="46" width="14" height="9" rx="3" fill={INK} />{face(32, 28, "#fff")}</g>],
  [ROSE, <g key="drop"><path d="M32 7c9 12 16 19 16 29a16 16 0 0 1-32 0c0-10 7-17 16-29z" fill={MINT} />{face(32, 37)}</g>],
  [BLUSH, <g key="leaf"><path d="M12 46C10 22 26 10 53 11c2 27-10 43-34 41z" fill={TEAL} /><path d="M11 54l12-12" stroke={INK} strokeWidth="4" strokeLinecap="round" />{face(35, 30, "#fff")}</g>],
  [MINT, <g key="heart"><path d="M32 54C16 43 9 34 9 25a12 12 0 0 1 23-5 12 12 0 0 1 23 5c0 9-7 18-23 29z" fill={ROSE} />{face(32, 30, "#fff")}</g>],
  [TEAL, <g key="plaster" transform="rotate(-18 32 32)"><rect x="6" y="20" width="52" height="24" rx="12" fill={PINK} /><rect x="20" y="20" width="24" height="24" fill={BLUSH} /><g fill={ROSE}><circle cx="13" cy="28" r="1.5" /><circle cx="13" cy="36" r="1.5" /><circle cx="51" cy="28" r="1.5" /><circle cx="51" cy="36" r="1.5" /></g>{face(32, 32)}</g>],
  [SUN, <g key="flask"><path d="M26 9h12v14l13 24a6 6 0 0 1-5 9H18a6 6 0 0 1-5-9l13-24z" fill="#fff" /><path d="M20 35h24l7 12a6 6 0 0 1-5 9H18a6 6 0 0 1-5-9z" fill={MINT} /><rect x="23" y="7" width="18" height="6" rx="3" fill={INK} />{face(32, 44)}</g>],
  [ROSE, <g key="mortar"><rect x="38" y="4" width="8" height="28" rx="4" fill={INK} transform="rotate(24 42 18)" /><path d="M10 28h44c0 15-7 23-15 24v4H25v-4c-8-1-15-9-15-24z" fill={SUN} />{face(32, 38)}</g>],
  [PINK, <g key="sun"><g stroke={INK} strokeWidth="4" strokeLinecap="round"><path d="M32 6v5M32 53v5M6 32h5M53 32h5M14 14l3 3M47 47l3 3M50 14l-3 3M17 47l-3 3" /></g><circle cx="32" cy="32" r="16" fill={SUN} />{face(32, 32)}</g>],
  [INK, <g key="moon"><circle cx="31" cy="34" r="18" fill={SUN} /><g fill={PINK}><circle cx="22" cy="25" r="3" /><circle cx="41" cy="44" r="2.4" /></g>{face(32, 34)}<circle cx="51" cy="15" r="2.4" fill="#fff" /><circle cx="14" cy="13" r="1.8" fill="#fff" /></g>],
];

export function Avatar({ n }: { n: number }) {
  const [background, drawing] = FACES[n];
  return (
    <svg className="avatar" viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="32" fill={background} />
      {drawing}
    </svg>
  );
}
