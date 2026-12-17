import { useId, useMemo, type CSSProperties, type ReactElement } from 'react';
import {
  EYE_COLORS,
  HAIR_COLORS,
  SHIRTS,
  SKIN_TONES,
  optionColor,
  type AvatarConfig,
} from '../avatar/avatar';
import { findThrowable } from '../store/throwables';

export type AvatarMood = 'idle' | 'turn' | 'hit' | 'ouch' | 'happy' | 'throw' | 'talk';

export interface FaceFx {
  key: number;
  itemId: string;
}

interface Props {
  config: AvatarConfig;
  size?: number;
  mood?: AvatarMood;
  /** -1..1 bakış yönü */
  gaze?: { x: number; y: number };
  /** Yüze bulaşan fırlatma izleri */
  faceFx?: FaceFx[];
  className?: string;
}

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.replace(/./g, '$&$&') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** amt < 0 koyulaştırır, > 0 açar */
function shade(hex: string, amt: number): string {
  const [r, g, b] = hexToRgb(hex);
  const t = amt < 0 ? 0 : 255;
  const p = Math.abs(amt);
  const mix = (c: number) => Math.round(c + (t - c) * p);
  return `rgb(${mix(r)}, ${mix(g)}, ${mix(b)})`;
}

function seeded(seed: number) {
  let s = (seed * 9301 + 49297) % 233280 || 1;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

/** Düzensiz sıvı lekesi yolu */
function blobPath(cx: number, cy: number, r: number, rnd: () => number, points = 9): string {
  const pts: [number, number][] = [];
  for (let i = 0; i < points; i++) {
    const a = (i / points) * Math.PI * 2;
    const rr = r * (0.7 + rnd() * 0.55);
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.85]);
  }
  let d = '';
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[(i + 1) % pts.length];
    const mx = (x0 + x1) / 2;
    const my = (y0 + y1) / 2;
    d += i === 0 ? `M${mx.toFixed(1)} ${my.toFixed(1)} ` : '';
    d += `Q${x1.toFixed(1)} ${y1.toFixed(1)} ${((x1 + pts[(i + 2) % pts.length][0]) / 2).toFixed(1)} ${((y1 + pts[(i + 2) % pts.length][1]) / 2).toFixed(1)} `;
  }
  return d + 'Z';
}

/** Erkek: daha geniş, köşeli çene */
const FACE_MALE =
  'M27.5 43 C27.5 24 37 17 50 17 C63 17 72.5 24 72.5 43 C72.5 56 68 65 60 69.5 C56 71.6 44 71.6 40 69.5 C32 65 27.5 56 27.5 43 Z';
/** Kadın: daha dar, yumuşak ve sivri çene */
const FACE_FEMALE =
  'M29 44 C29 25 38 18 50 18 C62 18 71 25 71 44 C71 57 63 68 50 70.5 C37 68 29 57 29 44 Z';

const SHOULDERS_MALE = 'M3 102 C5 84 19 77 37 75 L63 75 C81 77 95 84 97 102 Z';
const SHOULDERS_FEMALE = 'M13 102 C15 87 26 80 40 77 L60 77 C74 80 85 87 87 102 Z';

const LONG_BACK =
  'M24 44 C22 19 36 11 50 11 C64 11 78 19 76 44 C77 60 81 74 78 86 C72 90 64 88 61 82 L39 82 C36 88 28 90 22 86 C19 74 23 60 24 44 Z';
const BOB_BACK =
  'M23 44 C21 18 37 11 50 11 C63 11 79 18 77 44 L78 66 C72 70 66 68 64 67 L36 67 C34 68 28 70 22 66 Z';

function HairBack({ style, color }: { style: string; color: string }) {
  if (style === 'uzun') return <path d={LONG_BACK} fill={color} />;
  if (style === 'bob') return <path d={BOB_BACK} fill={color} />;
  if (style === 'topuz')
    return (
      <>
        <circle cx="50" cy="10" r="9" fill={color} />
        <circle cx="47" cy="7" r="3" fill="#fff" opacity="0.12" />
      </>
    );
  if (style === 'atkuyrugu')
    return (
      <path
        className="av-ponytail"
        d="M66 22 C82 22 86 40 82 58 C80 66 76 72 72 74 C76 62 76 46 68 34 Z"
        fill={color}
      />
    );
  return null;
}

function HairFront({ style, color }: { style: string; color: string }) {
  const hi = '#ffffff';
  switch (style) {
    case 'kisa':
      return (
        <>
          <path
            d="M27 43 C25 21 38 13 50 13 C63 13 75 21 73 43 C71 33 66 27 58 26 C50 25 41 28 35 30 C31 33 29 37 27 43 Z"
            fill={color}
          />
          <path d="M38 18 C44 15 54 15 60 18" stroke={hi} strokeWidth="1.4" opacity="0.18" fill="none" />
        </>
      );
    case 'yandan':
      return (
        <>
          <path
            d="M26 45 C24 20 40 11 55 13 C69 15 77 26 74 45 C72 34 68 28 62 26 C52 31 40 31 30 35 C28 38 27 41 26 45 Z"
            fill={color}
          />
          <path d="M42 17 C50 14 60 15 66 20" stroke={hi} strokeWidth="1.4" opacity="0.2" fill="none" />
        </>
      );
    case 'kivircik': {
      const circles = [];
      for (let i = 0; i <= 10; i++) {
        const a = Math.PI * (1.05 + (i / 10) * 0.9);
        circles.push(
          <circle
            key={i}
            cx={50 + Math.cos(a) * 24}
            cy={36 + Math.sin(a) * 20}
            r={7}
            fill={color}
          />,
        );
      }
      return (
        <>
          <path d="M26 42 C26 22 38 14 50 14 C62 14 74 22 74 42 C68 32 60 28 50 28 C40 28 32 32 26 42 Z" fill={color} />
          {circles}
          <circle cx="40" cy="20" r="2" fill={hi} opacity="0.15" />
          <circle cx="57" cy="18" r="2" fill={hi} opacity="0.15" />
        </>
      );
    }
    case 'uzun':
      return (
        <>
          <path
            d="M27 42 C27 21 40 14 50 14 C60 14 73 21 73 42 C69 31 61 26 52 27 C44 26 33 31 27 42 Z"
            fill={color}
          />
          <path d="M27 40 C25 52 26 62 30 70 L27 70 C23 60 23 50 27 40 Z" fill={color} />
          <path d="M73 40 C75 52 74 62 70 70 L73 70 C77 60 77 50 73 40 Z" fill={color} />
          <path d="M40 18 C46 15 56 15 62 18" stroke={hi} strokeWidth="1.4" opacity="0.2" fill="none" />
        </>
      );
    case 'bob':
      return (
        <>
          <path d="M27 38 C28 20 41 15 50 15 C59 15 72 20 73 38 C64 33 36 33 27 38 Z" fill={color} />
          <path d="M40 18 C46 16 56 16 62 18" stroke={hi} strokeWidth="1.4" opacity="0.2" fill="none" />
        </>
      );
    case 'topuz':
    case 'atkuyrugu':
      return (
        <>
          <path
            d="M27 42 C26 21 39 15 50 15 C61 15 74 21 73 42 C70 32 63 25 50 25 C37 25 30 32 27 42 Z"
            fill={color}
          />
          <path d="M38 19 C44 16 56 16 62 19" stroke={hi} strokeWidth="1.4" opacity="0.2" fill="none" />
        </>
      );
    case 'mohikan':
      return (
        <>
          <path d="M28 40 C28 26 38 19 50 19 C62 19 72 26 72 40 C66 30 34 30 28 40 Z" fill={color} opacity="0.35" />
          <path d="M44 32 C43 18 47 7 50 3 C53 7 57 18 56 32 C53 29 47 29 44 32 Z" fill={color} />
        </>
      );
    case 'kel':
      return <ellipse cx="44" cy="22" rx="6" ry="2.6" fill={hi} opacity="0.18" />;
    default:
      return null;
  }
}

function Glasses({ kind }: { kind: string }) {
  const frame = '#1c1c1f';
  const arms = (
    <>
      <path d="M33.5 45 L28 44" stroke={frame} strokeWidth="1.3" />
      <path d="M66.5 45 L72 44" stroke={frame} strokeWidth="1.3" />
    </>
  );
  switch (kind) {
    case 'yuvarlak':
      return (
        <g className="av-glasses">
          {arms}
          <circle cx="41" cy="46" r="6.3" fill="rgba(200,230,255,0.12)" stroke={frame} strokeWidth="1.4" />
          <circle cx="59" cy="46" r="6.3" fill="rgba(200,230,255,0.12)" stroke={frame} strokeWidth="1.4" />
          <path d="M47.3 45.5 Q50 43.5 52.7 45.5" stroke={frame} strokeWidth="1.3" fill="none" />
        </g>
      );
    case 'kare':
      return (
        <g className="av-glasses">
          {arms}
          <rect x="34" y="41" width="14" height="10" rx="2.4" fill="rgba(200,230,255,0.12)" stroke={frame} strokeWidth="1.5" />
          <rect x="52" y="41" width="14" height="10" rx="2.4" fill="rgba(200,230,255,0.12)" stroke={frame} strokeWidth="1.5" />
          <path d="M48 45 Q50 43.8 52 45" stroke={frame} strokeWidth="1.3" fill="none" />
        </g>
      );
    case 'kedi':
      return (
        <g className="av-glasses">
          {arms}
          <path d="M33 42 Q41 39 48 43 Q47 51 41 51 Q34 50 33 42 Z" fill="rgba(255,200,230,0.12)" stroke="#7d1f4a" strokeWidth="1.6" />
          <path d="M67 42 Q59 39 52 43 Q53 51 59 51 Q66 50 67 42 Z" fill="rgba(255,200,230,0.12)" stroke="#7d1f4a" strokeWidth="1.6" />
          <path d="M48 44 Q50 43 52 44" stroke="#7d1f4a" strokeWidth="1.3" fill="none" />
        </g>
      );
    case 'gunes':
      return (
        <g className="av-glasses">
          {arms}
          <path d="M33 42 L48 42 L47 48 Q45 52 40 52 Q34 51 33 46 Z" fill="#111" stroke={frame} strokeWidth="1.2" />
          <path d="M67 42 L52 42 L53 48 Q55 52 60 52 Q66 51 67 46 Z" fill="#111" stroke={frame} strokeWidth="1.2" />
          <path d="M48 43 L52 43" stroke={frame} strokeWidth="1.6" />
          <path d="M36 44 L40 44" stroke="#fff" strokeWidth="1" opacity="0.5" />
          <path d="M55 44 L59 44" stroke="#fff" strokeWidth="1" opacity="0.5" />
        </g>
      );
    default:
      return null;
  }
}

function FacialHair({ kind, color }: { kind: string; color: string }) {
  const stache = (
    <path
      d="M41.5 59.4 C44.5 56.4 48.5 56.8 50 58.2 C51.5 56.8 55.5 56.4 58.5 59.4 C55.5 60.8 52 60.2 50 59.6 C48 60.2 44.5 60.8 41.5 59.4 Z"
      fill={color}
    />
  );
  const jaw =
    'M28 46 C29 60 37 73 50 74 C63 73 71 60 72 46 C70 55 65 60 59 62 C56 67 44 67 41 62 C35 60 30 55 28 46 Z';
  switch (kind) {
    case 'biyik':
      return stache;
    case 'sakal':
      return (
        <>
          <path d={jaw} fill={color} />
          {stache}
        </>
      );
    case 'keci':
      return (
        <>
          <path d="M45 64.5 C45.5 71 54.5 71 55 64.5 C53 66.5 47 66.5 45 64.5 Z" fill={color} />
          {stache}
        </>
      );
    case 'kirli':
      return <path d={jaw} fill={color} opacity="0.28" />;
    default:
      return null;
  }
}

function Accessory({ kind, hairColor }: { kind: string; hairColor: string }) {
  switch (kind) {
    case 'kasket':
      return (
        <g>
          <path d="M26 35 C26 17 38 10 50 10 C62 10 74 17 74 35 C66 31 34 31 26 35 Z" fill="#3a3f48" />
          <path d="M26 35 C40 30 60 30 74 35 Q70 39 50 37 Q32 39 26 35 Z" fill="#2a2e35" />
          <path d="M60 33 Q78 32 86 38 Q74 41 62 37 Z" fill="#23272d" />
          <circle cx="50" cy="11" r="1.6" fill="#23272d" />
        </g>
      );
    case 'fotr':
      return (
        <g>
          <ellipse cx="50" cy="27" rx="31" ry="5.5" fill="#3b2a1e" />
          <path d="M32 27 C32 12 40 8 50 8 C60 8 68 12 68 27 Z" fill="#4a3526" />
          <path d="M33 22 L67 22 L68 27 L32 27 Z" fill="#1d1410" />
          <path d="M45 9 Q50 14 55 9" stroke="#2c1f16" strokeWidth="1.2" fill="none" />
        </g>
      );
    case 'bere':
      return (
        <g>
          <path d="M25 37 C24 14 39 7 50 7 C61 7 76 14 75 37 Z" fill="#b03a3a" />
          <rect x="24" y="30" width="52" height="8" rx="3" fill="#8f2c2c" />
          <path d="M30 31 V37 M36 31 V37 M42 31 V37 M48 31 V37 M54 31 V37 M60 31 V37 M66 31 V37" stroke="#7a2424" strokeWidth="0.8" />
          <circle cx="50" cy="7" r="5" fill="#f0e6dc" />
        </g>
      );
    case 'kupe':
      return (
        <g className="av-earrings">
          <circle cx="27.5" cy="55" r="1.7" fill="#e8c158" />
          <circle cx="27.5" cy="59" r="2.2" fill="none" stroke="#e8c158" strokeWidth="1" />
          <circle cx="72.5" cy="55" r="1.7" fill="#e8c158" />
          <circle cx="72.5" cy="59" r="2.2" fill="none" stroke="#e8c158" strokeWidth="1" />
        </g>
      );
    case 'bandana':
      return (
        <g>
          <path d="M27 32 Q50 24 73 32 L73 38 Q50 30 27 38 Z" fill="#c0392b" />
          <circle cx="40" cy="31" r="0.9" fill="#fff" />
          <circle cx="50" cy="29" r="0.9" fill="#fff" />
          <circle cx="60" cy="31" r="0.9" fill="#fff" />
          <path d="M73 34 L81 30 L79 36 Z M73 35 L80 41 L76 42 Z" fill="#a83226" />
        </g>
      );
    case 'kulaklik':
      return (
        <g>
          <path d="M26 46 C23 12 77 12 74 46" stroke="#24262b" strokeWidth="3.6" fill="none" />
          <rect x="22" y="41" width="8" height="13" rx="3.5" fill="#33363c" />
          <rect x="70" y="41" width="8" height="13" rx="3.5" fill="#33363c" />
          <rect x="23.5" y="43" width="3" height="9" rx="1.5" fill="#e0533f" />
          <rect x="73.5" y="43" width="3" height="9" rx="1.5" fill="#e0533f" />
        </g>
      );
    case 'cicek':
      return (
        <g transform="translate(68 25)">
          {[0, 72, 144, 216, 288].map((a) => (
            <ellipse key={a} cx="0" cy="-4" rx="3" ry="4.2" fill="#f48fb1" transform={`rotate(${a})`} />
          ))}
          <circle r="2.4" fill="#ffd54f" />
        </g>
      );
    case 'tac':
      return (
        <g>
          <path d="M35 19 L37 6 L43.5 13 L50 3 L56.5 13 L63 6 L65 19 Z" fill="#e5b93e" stroke="#a9801e" strokeWidth="0.8" />
          <circle cx="50" cy="13" r="1.8" fill="#d63a3a" />
          <circle cx="42" cy="16" r="1.2" fill="#3a8ad6" />
          <circle cx="58" cy="16" r="1.2" fill="#3a8ad6" />
        </g>
      );
    default:
      void hairColor;
      return null;
  }
}

function Eyes({
  mood,
  iris,
  lid,
  female,
}: {
  mood: AvatarMood;
  iris: string;
  lid: string;
  female: boolean;
}) {
  if (mood === 'hit' || mood === 'ouch') {
    return (
      <g className="av-eyes-closed" stroke="#2a1a14" strokeWidth="1.6" fill="none" strokeLinecap="round">
        <path d="M37 44 L44.5 46.2 L37 48.4" />
        <path d="M63 44 L55.5 46.2 L63 48.4" />
      </g>
    );
  }
  if (mood === 'happy') {
    return (
      <g stroke="#2a1a14" strokeWidth="1.7" fill="none" strokeLinecap="round">
        <path d="M36.5 47 Q41 42.5 45.5 47" />
        <path d="M54.5 47 Q59 42.5 63.5 47" />
      </g>
    );
  }
  const eye = (cx: number) => (
    <g className="av-eye">
      <ellipse cx={cx} cy="46" rx="4.8" ry="3.1" fill="#fbf8f3" />
      <g className="av-gaze">
        <g className="av-iris">
          <circle cx={cx} cy="46" r="2.5" fill={iris} />
          <circle cx={cx} cy="46" r="1.25" fill="#111" />
          <circle cx={cx + 0.9} cy="45.1" r="0.6" fill="#fff" />
        </g>
      </g>
      <path
        d={`M${cx - 5} 45.2 Q${cx} 41.6 ${cx + 5} 45.2`}
        stroke={female ? '#1d1412' : lid}
        strokeWidth={female ? 1.5 : 1.1}
        fill="none"
      />
      {female && (
        <path
          d={
            cx < 50
              ? `M${cx - 4.6} 44.6 L${cx - 6.4} 43.2 M${cx - 3.4} 43.4 L${cx - 4.8} 41.6`
              : `M${cx + 4.6} 44.6 L${cx + 6.4} 43.2 M${cx + 3.4} 43.4 L${cx + 4.8} 41.6`
          }
          stroke="#1d1412"
          strokeWidth="0.9"
          strokeLinecap="round"
        />
      )}
    </g>
  );
  return (
    <g className="av-eyes">
      {eye(41)}
      {eye(59)}
    </g>
  );
}

function Mouth({ mood, lip, female }: { mood: AvatarMood; lip: string; female: boolean }) {
  if (female && (mood === 'idle' || mood === 'turn')) {
    return (
      <g>
        <path d="M44.6 61.2 Q47.4 59.4 50 60.5 Q52.6 59.4 55.4 61.2 Q50 62.2 44.6 61.2 Z" fill={lip} />
        <path d="M44.6 61.2 Q50 65 55.4 61.2 Q50 62.2 44.6 61.2 Z" fill={lip} opacity="0.85" />
        <path d="M47.5 62.6 Q50 63.3 52.5 62.6" stroke="#fff" strokeWidth="0.5" opacity="0.35" fill="none" />
      </g>
    );
  }
  switch (mood) {
    case 'happy':
    case 'throw':
      return (
        <g>
          <path d="M43 60 Q50 68 57 60 Q50 62.6 43 60 Z" fill="#5b1c1f" />
          <path d="M44.6 60.5 Q50 62.4 55.4 60.5 L54.8 61.7 Q50 63.1 45.2 61.7 Z" fill="#fff" />
          <path d="M43 60 Q50 68 57 60" stroke={lip} strokeWidth="1.3" fill="none" />
        </g>
      );
    case 'hit':
      return (
        <path
          d="M43 63 Q45.5 59.8 48 62.6 Q50.5 65.4 53 62.2 Q55.5 59.4 57.2 62.6"
          stroke={lip}
          strokeWidth="1.7"
          fill="none"
          strokeLinecap="round"
        />
      );
    case 'ouch':
      return <ellipse cx="50" cy="62.6" rx="3" ry="3.8" fill="#4a1517" stroke={lip} strokeWidth="1" />;
    case 'turn':
      return (
        <path d="M45.5 62 Q51 61.6 55.5 59.8" stroke={lip} strokeWidth="1.7" fill="none" strokeLinecap="round" />
      );
    case 'talk':
      return <ellipse className="av-talk" cx="50" cy="61.8" rx="3.4" ry="2" fill="#4a1517" stroke={lip} strokeWidth="1" />;
    default:
      return (
        <path d="M45 61.4 Q50 63.4 55 61.4" stroke={lip} strokeWidth="1.8" fill="none" strokeLinecap="round" />
      );
  }
}

function Brows({ mood, color, female }: { mood: AvatarMood; color: string; female: boolean }) {
  let left = 'M35.5 39.6 Q41 36.6 46 38.8';
  let right = 'M54 38.8 Q59 36.6 64.5 39.6';
  if (mood === 'hit' || mood === 'ouch') {
    left = 'M35.5 38 Q41 38.6 46 41';
    right = 'M54 41 Q59 38.6 64.5 38';
  } else if (mood === 'turn') {
    left = 'M35.5 38.6 Q41 35 46 37.6';
  } else if (mood === 'happy' || mood === 'throw') {
    left = 'M35.5 38.4 Q41 35.2 46 37.4';
    right = 'M54 37.4 Q59 35.2 64.5 38.4';
  }
  return (
    <g
      stroke={color}
      strokeWidth={female ? 1.5 : 2.7}
      fill="none"
      strokeLinecap="round"
      transform={female ? 'translate(0 -0.8)' : undefined}
    >
      <path d={left} />
      <path d={right} />
    </g>
  );
}

/** Yüze bulaşan izler (yüz şekliyle kırpılır) + kafa çevresi efektleri */
function FaceSplats({ fx, clipId }: { fx: FaceFx[]; clipId: string }) {
  return (
    <>
      {fx.map((f) => {
        const item = findThrowable(f.itemId);
        if (!item) return null;
        const rnd = seeded(f.key + item.id.length * 31);
        const inside: ReactElement[] = [];
        const outside: ReactElement[] = [];

        if (item.kind === 'splat' || item.kind === 'smash') {
          const base = item.id === 'yumurta' ? '#fff7e6' : item.id === 'pasta' ? '#fffaf0' : item.color;
          const cx = 42 + rnd() * 16;
          const cy = 36 + rnd() * 14;
          inside.push(
            <path key="b0" d={blobPath(cx, cy, 13 + rnd() * 4, rnd, 11)} fill={base} opacity="0.96" />,
          );
          for (let i = 0; i < 4; i++) {
            inside.push(
              <path
                key={`b${i + 1}`}
                d={blobPath(30 + rnd() * 40, 26 + rnd() * 38, 3 + rnd() * 4, rnd, 7)}
                fill={base}
                opacity="0.9"
              />,
            );
          }
          for (let i = 0; i < 4; i++) {
            const x = cx - 9 + rnd() * 18;
            const w = 1.6 + rnd() * 1.6;
            inside.push(
              <g key={`d${i}`} className="av-drip" style={{ animationDelay: `${0.2 + rnd() * 1.2}s` } as CSSProperties}>
                <rect x={x - w / 2} y={cy} width={w} height={14 + rnd() * 18} rx={w / 2} fill={base} />
                <circle cx={x} cy={cy + 14 + rnd() * 18} r={w * 0.85} fill={base} />
              </g>,
            );
          }
          if (item.id === 'yumurta') {
            inside.push(<circle key="yolk" cx={cx + 2} cy={cy - 1} r="5.5" fill="#f4b223" />);
            inside.push(<circle key="yolk-hi" cx={cx + 0.5} cy={cy - 2.6} r="1.5" fill="#fff" opacity="0.6" />);
            outside.push(
              <path key="shell" d="M58 14 L64 10 L67 15 L71 12 L70 20 L60 21 Z" fill="#f3ead8" stroke="#d6c7a8" strokeWidth="0.6" />,
            );
          }
          if (item.id === 'domates') {
            for (let i = 0; i < 6; i++) {
              inside.push(
                <ellipse key={`s${i}`} cx={cx - 7 + rnd() * 14} cy={cy - 5 + rnd() * 10} rx="1.1" ry="0.7" fill="#f2df7a" />,
              );
            }
            inside.push(<path key="skin" d={blobPath(cx + 6, cy + 4, 4, rnd, 6)} fill="#a8160f" />);
          }
          if (item.id === 'pasta') {
            inside.push(<circle key="cherry" cx={cx} cy={cy - 6} r="3" fill="#c3102a" />);
            inside.push(<path key="crust" d="M30 56 L38 52 L41 58 L33 61 Z" fill="#d49a52" />);
          }
          if (item.kind === 'smash') {
            for (let i = 0; i < 9; i++) {
              inside.push(
                <ellipse
                  key={`k${i}`}
                  cx={30 + rnd() * 40}
                  cy={28 + rnd() * 34}
                  rx="0.9"
                  ry="1.5"
                  fill="#1a1210"
                  transform={`rotate(${rnd() * 180} ${30 + rnd() * 40} ${28 + rnd() * 34})`}
                />,
              );
            }
            outside.push(
              <g key="rind" transform={`translate(${40 + rnd() * 10} 8) rotate(${-20 + rnd() * 40})`}>
                <path d="M-12 0 A12 12 0 0 0 12 0 Z" fill="#e8445a" />
                <path d="M-12 0 A12 12 0 0 0 12 0" stroke="#2f8f3a" strokeWidth="2.6" fill="none" />
                <path d="M-10 0.6 A10 10 0 0 0 10 0.6" stroke="#f4f1d0" strokeWidth="0.9" fill="none" />
              </g>,
            );
          }
          inside.push(
            <ellipse key="gloss" cx={cx - 4} cy={cy - 5} rx="4" ry="1.8" fill="#fff" opacity="0.35" />,
          );
        } else if (item.kind === 'bounce') {
          inside.push(<ellipse key="bump" cx={44 + rnd() * 12} cy="30" rx="6" ry="4.5" fill="#e0685a" opacity="0.65" />);
          inside.push(
            <path key="print" d="M38 34 q4 -3 8 0 q4 3 8 0 q4 -3 8 0" stroke="#6b4a3a" strokeWidth="1.2" fill="none" opacity="0.5" />,
          );
          outside.push(
            <g key="stars" className="av-stars">
              {[0, 120, 240].map((a) => (
                <path
                  key={a}
                  d="M0 -3.4 L1 -1 L3.4 -1 L1.5 0.6 L2.2 3 L0 1.6 L-2.2 3 L-1.5 0.6 L-3.4 -1 L-1 -1 Z"
                  fill="#ffd54a"
                  stroke="#b8860b"
                  strokeWidth="0.4"
                  transform={`rotate(${a} 50 14) translate(${50 + 20} 14)`}
                />
              ))}
            </g>,
          );
        } else if (item.kind === 'flower') {
          inside.push(<ellipse key="bl1" cx="35" cy="56" rx="6" ry="3.4" fill="#ff6b8a" opacity="0.45" />);
          inside.push(<ellipse key="bl2" cx="65" cy="56" rx="6" ry="3.4" fill="#ff6b8a" opacity="0.45" />);
          for (let i = 0; i < 3; i++) {
            outside.push(
              <path
                key={`h${i}`}
                className="av-heart"
                style={{ animationDelay: `${i * 0.45}s` } as CSSProperties}
                transform={`translate(${30 + i * 20} 22)`}
                d="M0 2.6 C-3.6 -0.6 -2.6 -4 0 -2.4 C2.6 -4 3.6 -0.6 0 2.6 Z"
                fill={item.color}
              />,
            );
          }
        } else if (item.kind === 'confetti') {
          const cols = ['#ffd54a', '#ff5c8a', '#4fc3f7', '#7ee081', '#b388ff', '#ff9f43'];
          for (let i = 0; i < 16; i++) {
            const x = 26 + rnd() * 48;
            const y = 12 + rnd() * 50;
            outside.push(
              <rect
                key={`c${i}`}
                x={x}
                y={y}
                width="2.6"
                height="1.4"
                fill={cols[i % cols.length]}
                transform={`rotate(${rnd() * 180} ${x} ${y})`}
              />,
            );
          }
        }

        return (
          <g key={f.key} className="av-fx">
            <g clipPath={`url(#${clipId})`}>{inside}</g>
            {outside}
          </g>
        );
      })}
    </>
  );
}

/** Katmanlı, animasyonlu insan avatarı (SVG). */
export function Avatar({ config, size = 56, mood = 'idle', gaze, faceFx, className }: Props) {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9]/g, '');
  const skin = optionColor(SKIN_TONES, config.skin);
  const hair = optionColor(HAIR_COLORS, config.hairColor);
  const iris = optionColor(EYE_COLORS, config.eyeColor);
  const shirt = optionColor(SHIRTS, config.shirt);
  const skinShadow = shade(skin, -0.22);
  const skinDeep = shade(skin, -0.38);
  const skinLight = shade(skin, 0.18);
  const hairDark = shade(hair, -0.3);
  const female = config.gender === 'kadin';
  const facePath = female ? FACE_FEMALE : FACE_MALE;
  const lip =
    config.makeup === 'ruj' || config.makeup === 'ikisi'
      ? '#b5283a'
      : female
        ? '#c4707a'
        : shade(skin, -0.42);
  const blush = config.makeup === 'allik' || config.makeup === 'ikisi';
  const hatOn = ['kasket', 'fotr', 'bere'].includes(config.accessory);

  const timing = useMemo(
    () => ({
      ['--blink-delay' as string]: `${(Math.random() * 4).toFixed(2)}s`,
      ['--blink-dur' as string]: `${(4 + Math.random() * 2.5).toFixed(2)}s`,
      ['--sway-delay' as string]: `${(-Math.random() * 6).toFixed(2)}s`,
      ['--breath-delay' as string]: `${(-Math.random() * 4).toFixed(2)}s`,
    }),
    [],
  );

  const gx = Math.max(-1, Math.min(1, gaze?.x ?? 0)) * 1.5;
  const gy = Math.max(-1, Math.min(1, gaze?.y ?? 0)) * 0.9;

  return (
    <svg
      className={['avatar', `avatar--${mood}`, className].filter(Boolean).join(' ')}
      viewBox="0 0 100 100"
      width={size}
      height={size}
      aria-hidden
      focusable="false"
      style={{
        ...timing,
        ['--gx' as string]: `${gx}px`,
        ['--gy' as string]: `${gy}px`,
      }}
    >
      <defs>
        <radialGradient id={`sk${uid}`} cx="40%" cy="35%" r="70%">
          <stop offset="0%" stopColor={skinLight} />
          <stop offset="60%" stopColor={skin} />
          <stop offset="100%" stopColor={skinShadow} />
        </radialGradient>
        <linearGradient id={`sh${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={shade(shirt, 0.12)} />
          <stop offset="100%" stopColor={shade(shirt, -0.3)} />
        </linearGradient>
        <linearGradient id={`hr${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={shade(hair, 0.15)} />
          <stop offset="100%" stopColor={hairDark} />
        </linearGradient>
        <clipPath id={`fc${uid}`}>
          <path d={facePath} />
        </clipPath>
      </defs>

      <g className="av-body">
        {/* Omuzlar + gömlek */}
        <path d={female ? SHOULDERS_FEMALE : SHOULDERS_MALE} fill={`url(#sh${uid})`} />
        <path d="M40 76 L50 89 L60 76" stroke={shade(shirt, -0.4)} strokeWidth="1.6" fill="none" />
        <path d="M38 76 L44 74 L50 86 L56 74 L62 76" stroke={shade(shirt, 0.25)} strokeWidth="1" fill="none" opacity="0.6" />

        {/* Fırlatma kolu */}
        <g className="av-arm">
          <path d="M72 88 L86 62" stroke={`url(#sh${uid})`} strokeWidth="10" strokeLinecap="round" />
          <circle cx="87" cy="59" r="5" fill={skin} stroke={skinShadow} strokeWidth="0.8" />
        </g>

        <g className="av-head">
          <HairBack style={hatOn && config.hairStyle === 'topuz' ? 'kisa' : config.hairStyle} color={`url(#hr${uid})`} />

          {/* Boyun */}
          {female ? (
            <path d="M44 60 L44 79 Q50 83 56 79 L56 60 Z" fill={skinShadow} />
          ) : (
            <>
              <path d="M41 60 L41 78 Q50 84 59 78 L59 60 Z" fill={skinShadow} />
              <path d="M49 72 Q50 74.5 51 72" stroke={skinDeep} strokeWidth="0.9" fill="none" opacity="0.6" />
            </>
          )}
          <ellipse cx="50" cy="67" rx="9" ry="3" fill="#000" opacity="0.14" />

          {/* Kulaklar */}
          <ellipse cx="27.6" cy="48" rx="3.8" ry="6" fill={skin} />
          <ellipse cx="72.4" cy="48" rx="3.8" ry="6" fill={skin} />
          <path d="M27 45 Q25.6 48 27.4 51" stroke={skinDeep} strokeWidth="0.8" fill="none" />
          <path d="M73 45 Q74.4 48 72.6 51" stroke={skinDeep} strokeWidth="0.8" fill="none" />

          {/* Yüz */}
          <path d={facePath} fill={`url(#sk${uid})`} />
          <path
            d="M32 58 C36 66 43 70 50 70.6 C57 70 64 66 68 58 C64 64 57 68 50 68.4 C43 68 36 64 32 58 Z"
            fill={skinDeep}
            opacity="0.25"
          />

          {(blush || mood === 'happy') && (
            <>
              <ellipse cx="35.5" cy="55" rx="5" ry="2.8" fill="#ff7a8a" opacity="0.32" />
              <ellipse cx="64.5" cy="55" rx="5" ry="2.8" fill="#ff7a8a" opacity="0.32" />
            </>
          )}

          <Eyes mood={mood} iris={iris} lid={skinDeep} female={female} />
          <Brows mood={mood} color={hairDark} female={female} />

          {/* Burun */}
          <path
            d="M50.4 46.5 C49.8 51.6 47.6 54.4 48.4 55.6 C49.3 56.5 51 56.5 52 55.7"
            stroke={skinDeep}
            strokeWidth="1.1"
            fill="none"
            strokeLinecap="round"
          />
          <ellipse cx="52.4" cy="53" rx="1.2" ry="2.4" fill="#fff" opacity="0.14" />

          <FacialHair kind={config.facial} color={hairDark} />
          <Mouth mood={mood} lip={lip} female={female} />

          <g fill={`url(#hr${uid})`}>
            {!(hatOn && ['kisa', 'yandan', 'kivircik', 'mohikan'].includes(config.hairStyle)) && (
              <HairFront style={config.hairStyle} color={`url(#hr${uid})`} />
            )}
            {hatOn && config.hairStyle !== 'kel' && (
              <>
                <path d="M27 44 C26 38 27 35 29 34 L31 44 Z" fill={`url(#hr${uid})`} />
                <path d="M73 44 C74 38 73 35 71 34 L69 44 Z" fill={`url(#hr${uid})`} />
              </>
            )}
          </g>

          <Glasses kind={config.glasses} />
          <Accessory kind={config.accessory} hairColor={hair} />

          {faceFx && faceFx.length > 0 && <FaceSplats fx={faceFx} clipId={`fc${uid}`} />}
        </g>
      </g>
    </svg>
  );
}
