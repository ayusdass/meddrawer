import { useId } from "react";

const TABLETS = [90, 330].flatMap((y) => [0, 1, 2, 3, 4].map((i) => ({ x: 78 + i * 121, y })));
const OUTLINE =
  "M24 2H616a22 22 0 0 1 22 22V396a22 22 0 0 1-22 22H24A22 22 0 0 1 2 396V24A22 22 0 0 1 24 2Z";

/** The sample strip from the prototype: a drawing, not a real product. `blank` leaves out its name and date. */
export function Strip({ blank = false }: { blank?: boolean }) {
  const id = useId();
  return (
    <svg className="strip" viewBox="0 0 640 420" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}foil`} x2="1" y2="1">
          <stop stopColor="#f4f7f9" />
          <stop offset=".3" stopColor="#c3ccd4" />
          <stop offset=".48" stopColor="#fbfcfd" />
          <stop offset=".72" stopColor="#b4bfc9" />
          <stop offset="1" stopColor="#e6ebef" />
        </linearGradient>
        <radialGradient id={`${id}dome`} cx=".35" cy=".3">
          <stop stopColor="#fff" />
          <stop offset="1" stopColor="#b9c4cd" />
        </radialGradient>
        <pattern
          id={`${id}hatch`}
          width="9"
          height="9"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <path d="M0 0H9M0 0V9" stroke="#fff" strokeWidth="1.4" opacity=".55" />
        </pattern>
      </defs>
      <path d={OUTLINE} fill={`url(#${id}foil)`} />
      <path d={OUTLINE} fill={`url(#${id}hatch)`} />
      <rect x="2" y="155" width="636" height="110" fill="#00736e" />
      {!blank && (
        <g fill="#fff" fontSize="23">
          <text x="30" y="209" fontSize="50" fontWeight="750">
            Paracetamol
          </text>
          <text x="30" y="246">Tablets IP 650 mg</text>
          <text x="610" y="246" textAnchor="end">
            EXP 08/2028
          </text>
        </g>
      )}
      {TABLETS.map(({ x, y }) => (
        <g key={`${x} ${y}`}>
          <ellipse cx={x + 4} cy={y + 7} rx="50" ry="50" fill="#8a97a3" opacity=".45" />
          <circle cx={x} cy={y} r="49" fill={`url(#${id}dome)`} />
          <circle cx={x} cy={y} r="36" fill="#dfe7ea" />
          <circle cx={x - 2} cy={y - 3} r="34" fill="#fff" />
          <path d={`M${x - 22} ${y}h40`} stroke="#dfe7ea" strokeWidth="4" />
          <path
            d={`M${x - 36} ${y - 17}a40 40 0 0 1 32-23`}
            fill="none"
            stroke="#fff"
            strokeWidth="7"
            strokeLinecap="round"
            opacity=".9"
          />
        </g>
      ))}
      <path d="M2 210H22M618 210H638" stroke="#fff" strokeWidth="3" strokeDasharray="5 5" />
    </svg>
  );
}
