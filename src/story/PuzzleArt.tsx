import { motion } from 'motion/react';

/**
 * Illustration de l'intro : une face du puzzle de l'épreuve principale,
 * mélangée, avec les couleurs standard du puzzle (schéma WCA pour le cube).
 */

const CUBE = { W: '#FFFFFF', Y: '#FFD500', G: '#009B48', B: '#0046AD', R: '#B71234', O: '#FF5800' };
const CUBE6 = [CUBE.W, CUBE.G, CUBE.R, CUBE.Y, CUBE.B, CUBE.O];
const PYRA = ['#E8202A', '#009B48', '#0046AD', '#FFD500'];
const MINX = ['#FFFFFF', '#0B3D91', '#C8102E', '#006B3F', '#7A3E9D', '#FFD500', '#9DA3A6', '#7ED957', '#FF6A13', '#F49AC1', '#5BC2E7', '#F3E5AB'];
const BODY = '#141418';

/** Suite pseudo-aléatoire fixe : la même face à chaque affichage. */
function picker(palette: string[], seed: number) {
  // mulberry32 : entiers 32 bits, sans perte de précision.
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return palette[((t ^ (t >>> 14)) >>> 0) % palette.length]!;
  };
}

type Pt = [number, number];
const poly = (pts: Pt[]) => pts.map((p) => p.map((v) => v.toFixed(2)).join(',')).join(' ');
/** Rapproche un polygone de son centre : l'espace entre les stickers. */
function inset(pts: Pt[], k: number): Pt[] {
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
  const cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  return pts.map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * k]);
}
const lerp = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

const SIZE = { '222': 2, '333': 3, '333oh': 3, '333bf': 3, '333fm': 3, '333mbf': 3, '333ft': 3, '444': 4, '444bf': 4, '555': 5, '555bf': 5, '666': 6, '777': 7 } as const;

function Sticker({ i, children }: { i: number; children: React.ReactElement }) {
  return (
    <motion.g initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.15 + i * 0.03, duration: 0.35, ease: [0.2, 0.8, 0.2, 1] }} style={{ transformBox: 'fill-box', transformOrigin: 'center' }}>
      {children}
    </motion.g>
  );
}

function Cube({ n }: { n: number }) {
  const next = picker(CUBE6, 7 + n);
  const gap = n <= 3 ? 7 : n <= 5 ? 5 : 4;
  const cell = (220 - gap * (n + 1)) / n;
  const r = Math.max(3, cell * 0.16);
  return (
    <>
      <rect x="0" y="0" width="220" height="220" rx="26" fill={BODY} />
      {Array.from({ length: n * n }, (_, i) => (
        <Sticker key={i} i={i}>
          <rect x={gap + (i % n) * (cell + gap)} y={gap + Math.floor(i / n) * (cell + gap)} width={cell} height={cell} rx={r} fill={next()} />
        </Sticker>
      ))}
    </>
  );
}

function Pyraminx() {
  const L = 236;
  const H = (L * Math.sqrt(3)) / 2;
  const s = L / 3;
  const next = picker(PYRA, 11);
  const tris: Pt[][] = [];
  for (let k = 0; k < 3; k++) {
    const yt = (k * H) / 3 + 8;
    const yb = ((k + 1) * H) / 3 + 8;
    const x0 = L / 2 - ((k + 1) * s) / 2 - 8;
    for (let j = 0; j <= k; j++) tris.push([[x0 + j * s, yb], [x0 + (j + 1) * s, yb], [x0 + (j + 0.5) * s, yt]]);
    for (let j = 0; j < k; j++) tris.push([[x0 + (j + 0.5) * s, yt], [x0 + (j + 1.5) * s, yt], [x0 + (j + 1) * s, yb]]);
  }
  return (
    <>
      <polygon points={poly([[-14, H + 18], [L - 2, H + 18], [L / 2 - 8, -8]])} fill={BODY} strokeLinejoin="round" stroke={BODY} strokeWidth="14" />
      {tris.map((t, i) => (
        <Sticker key={i} i={i}>
          <polygon points={poly(inset(t, 0.82))} fill={next()} strokeLinejoin="round" stroke="none" />
        </Sticker>
      ))}
    </>
  );
}

function Skewb() {
  const next = picker(CUBE6, 5);
  const m: Pt[] = [[110, 8], [212, 110], [110, 212], [8, 110]];
  const c: Pt[] = [[8, 8], [212, 8], [212, 212], [8, 212]];
  const pieces: Pt[][] = [m, [c[0]!, m[0]!, m[3]!], [c[1]!, m[1]!, m[0]!], [c[2]!, m[2]!, m[1]!], [c[3]!, m[3]!, m[2]!]];
  return (
    <>
      <rect x="0" y="0" width="220" height="220" rx="26" fill={BODY} />
      {pieces.map((p, i) => (
        <Sticker key={i} i={i}>
          <polygon points={poly(inset(p, i === 0 ? 0.88 : 0.78))} fill={next()} />
        </Sticker>
      ))}
    </>
  );
}

function Megaminx() {
  const next = picker(MINX, 3);
  const C: Pt = [115, 120];
  const at = (r: number, i: number): Pt => [C[0] + r * Math.cos(((-90 + 72 * i) * Math.PI) / 180), C[1] + r * Math.sin(((-90 + 72 * i) * Math.PI) / 180)];
  const V = [0, 1, 2, 3, 4].map((i) => at(118, i));
  const I = [0, 1, 2, 3, 4].map((i) => at(50, i));
  const t = 0.34;
  const pieces: Pt[][] = [I];
  for (let i = 0; i < 5; i++) {
    const a = V[i]!;
    const b = V[(i + 1) % 5]!;
    const p = V[(i + 4) % 5]!;
    pieces.push([a, lerp(a, b, t), I[i]!, lerp(a, p, t)]);
    pieces.push([lerp(a, b, t), lerp(b, a, t), I[(i + 1) % 5]!, I[i]!]);
  }
  return (
    <>
      <polygon points={poly(V.map((v) => lerp(C, v, 1.07)))} fill={BODY} stroke={BODY} strokeWidth="14" strokeLinejoin="round" />
      {pieces.map((p, i) => (
        <Sticker key={i} i={i}>
          <polygon points={poly(inset(p, 0.84))} fill={next()} strokeLinejoin="round" />
        </Sticker>
      ))}
    </>
  );
}

function Square1() {
  const next = picker([CUBE.W, CUBE.Y], 4);
  const C: Pt = [110, 110];
  const h = 100;
  /** Point du bord du carré dans la direction `deg`. */
  const edge = (deg: number): Pt => {
    const a = (deg * Math.PI) / 180;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    const k = h / Math.max(Math.abs(dx), Math.abs(dy));
    return [C[0] + dx * k, C[1] + dy * k];
  };
  const pieces: Pt[][] = [];
  for (let q = 0; q < 4; q++) {
    const base = q * 90;
    pieces.push([C, edge(base - 15), edge(base + 15)]);
    pieces.push([C, edge(base + 15), edge(base + 45), edge(base + 75)]);
  }
  return (
    <>
      <rect x="0" y="0" width="220" height="220" rx="22" fill={BODY} />
      {pieces.map((p, i) => (
        <Sticker key={i} i={i}>
          <polygon points={poly(inset(p, i % 2 === 0 ? 0.8 : 0.9))} fill={next()} strokeLinejoin="round" />
        </Sticker>
      ))}
    </>
  );
}

function Clock() {
  const hours = [3, 0, 7, 10, 5, 1, 8, 11, 4];
  const pos = [48, 110, 172];
  return (
    <>
      <circle cx="110" cy="110" r="114" fill="#1D3E8C" />
      <circle cx="110" cy="110" r="100" fill="#2B57B8" />
      {[79, 141].flatMap((x) => [79, 141].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r="6.5" fill="#FFD500" stroke="#1D3E8C" strokeWidth="3" />))}
      {hours.map((hr, i) => {
        const cx = pos[i % 3]!;
        const cy = pos[Math.floor(i / 3)]!;
        const a = ((hr * 30 - 90) * Math.PI) / 180;
        return (
          <Sticker key={i} i={i}>
            <g>
              <circle cx={cx} cy={cy} r="23" fill="#F6F4EE" />
              <line x1={cx} y1={cy} x2={cx + Math.cos(a) * 16} y2={cy + Math.sin(a) * 16} stroke="#0F0F12" strokeWidth="4.5" strokeLinecap="round" />
              <circle cx={cx} cy={cy} r="3.5" fill="#0F0F12" />
              <circle cx={cx} cy={cy - 18} r="2.2" fill="#E8202A" />
            </g>
          </Sticker>
        );
      })}
    </>
  );
}

export function PuzzleArt({ event }: { event: string }) {
  const n = SIZE[event as keyof typeof SIZE];
  const art =
    n !== undefined ? <Cube n={n} /> : event === 'pyram' ? <Pyraminx /> : event === 'skewb' ? <Skewb /> : event === 'minx' ? <Megaminx /> : event === 'sq1' ? <Square1 /> : event === 'clock' ? <Clock /> : <Cube n={3} />;
  return (
    <svg viewBox="-10 -10 240 240" width="232" height="232" aria-hidden="true" className="overflow-visible">
      {art}
    </svg>
  );
}
