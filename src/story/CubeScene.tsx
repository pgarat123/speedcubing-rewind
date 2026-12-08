import { motion, useMotionValue, useTransform, type MotionValue } from 'motion/react';
import { createContext } from 'react';
import { CARD_H, CARD_W } from './CardFrame';
import { scrambled, solvedColor, type CubeLayout } from './cube';

/**
 * Le cube de la story, en CSS 3D, et la caméra qui le filme.
 *
 * Géométrie : le cube est centré dans la carte (405 × 720). La caméra est
 * une transformation 2D (déplacement + zoom) appliquée par-dessus la
 * perspective : pour plonger dans une case, on la grossit jusqu'à ce
 * qu'elle couvre toute la carte, et la carte prend le relais.
 */

/** Le cube de la story, pour l'intro qui le montre en entier. */
export const CubeLayoutCtx = createContext<CubeLayout | null>(null);

/** Côté d'une face, joint et taille d'une case, en px de carte. */
export const FACE = 220;
const GAP = 7;
const CELL = (FACE - 4 * GAP) / 3;
const PITCH = CELL + GAP;
const PERSPECTIVE = 900;
/** Agrandissement de la face avant par la perspective (elle est à FACE / 2 devant le centre). */
const NEAR = PERSPECTIVE / (PERSPECTIVE - FACE / 2);

export interface Camera {
  x: number;
  y: number;
  s: number;
}

/** Caméra plongée dans une case de la face avant : la case couvre toute la carte. */
export function coverCamera(slot: number): Camera {
  const dx = ((slot % 3) - 1) * PITCH * NEAR;
  const dy = (Math.floor(slot / 3) - 1) * PITCH * NEAR;
  // Un peu plus que la hauteur : les coins arrondis de la case restent hors champ.
  const s = (Math.max(CARD_W, CARD_H) / (CELL * NEAR)) * 1.15;
  return { x: -s * dx, y: -s * dy, s };
}

/** Vue d'ensemble entre deux chapitres : le cube au milieu. */
export const CENTER_CAMERA: Camera = { x: 0, y: -20, s: 1.15 };
/** Vue de l'intro : le cube en haut de la carte, au-dessus du titre. */
export const INTRO_CAMERA: Camera = { x: 0, y: -128, s: 0.92 };
/** Inclinaison en vue d'ensemble, pour voir le dessus et le côté droit. */
export const TILT = { x: -18, y: -28 };

export interface CubeMotion {
  camX: MotionValue<number>;
  camY: MotionValue<number>;
  camS: MotionValue<number>;
  /** Rotation du cube : -90° × index de la face avant. */
  rotY: MotionValue<number>;
  tiltX: MotionValue<number>;
  tiltY: MotionValue<number>;
}

export function CubeScene({ layout, base, solved, m }: { layout: CubeLayout; base: number; solved: boolean; m: CubeMotion }) {
  const yaw = useTransform(() => m.rotY.get() + m.tiltY.get());
  // Faces latérales autour de la face de base : la précédente, elle, les deux suivantes.
  const sides = [base - 1, base, base + 1, base + 2];
  const colorsOf = (k: number) => {
    if (solved && layout.recapFace >= 0) return Array(9).fill(solvedColor(k - layout.recapFace)) as string[];
    return layout.faces[k]?.stickers ?? scrambled(50 + k);
  };
  const cap = (pos: 'top' | 'bottom') => (solved ? Array(9).fill(solvedColor(pos)) : scrambled(pos === 'top' ? 90 + base : 95 + base)) as string[];
  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0"
      style={{ x: m.camX, y: m.camY, scale: m.camS, transformOrigin: '50% 50%' }}
    >
      <div className="absolute inset-0" style={{ perspective: PERSPECTIVE, perspectiveOrigin: '50% 50%' }}>
        <motion.div
          className="absolute"
          style={{ left: (CARD_W - FACE) / 2, top: (CARD_H - FACE) / 2, width: FACE, height: FACE, transformStyle: 'preserve-3d', rotateX: m.tiltX, rotateY: yaw }}
        >
          {sides.map((k) => (
            <Face key={k} colors={colorsOf(k)} transform={`rotateY(${90 * k}deg) translateZ(${FACE / 2}px)`} />
          ))}
          <Face colors={cap('top')} transform={`rotateY(${90 * base}deg) rotateX(90deg) translateZ(${FACE / 2}px)`} />
          <Face colors={cap('bottom')} transform={`rotateY(${90 * base}deg) rotateX(-90deg) translateZ(${FACE / 2}px)`} />
        </motion.div>
      </div>
    </motion.div>
  );
}

function Face({ colors, transform }: { colors: string[]; transform: string }) {
  return (
    <div
      className="absolute inset-0 grid grid-cols-3 rounded-[18px] bg-[#050507] backface-hidden"
      style={{ transform, padding: GAP, gap: GAP }}
    >
      {colors.map((c, i) => (
        <div
          key={i}
          className="rounded-[11px]"
          style={{
            background: c,
            boxShadow: 'inset 0 2px 0 rgba(255,255,255,.3), inset 0 -3px 0 rgba(0,0,0,.16)',
            // Résolution du cube avant le récap : les cases changent de couleur l'une après l'autre.
            transition: `background-color .35s ease ${i * 30}ms`,
          }}
        />
      ))}
    </div>
  );
}

/** Cube immobile (l'intro) : mêmes réglages que la scène, pour un passage sans saut. */
export function useStillCube(camera: Camera, tilt: { x: number; y: number }, rotY = 0): CubeMotion {
  return {
    camX: useMotionValue(camera.x),
    camY: useMotionValue(camera.y),
    camS: useMotionValue(camera.s),
    rotY: useMotionValue(rotY),
    tiltX: useMotionValue(tilt.x),
    tiltY: useMotionValue(tilt.y),
  };
}
