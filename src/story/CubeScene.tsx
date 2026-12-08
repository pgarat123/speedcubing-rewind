import { motion, useMotionValue, useTransform, type MotionValue } from 'motion/react';
import { createContext } from 'react';
import { CARD_H, CARD_W } from './CardFrame';
import { FACE_TRANSFORM, IDENTITY, matrix3d, type CubeLayout, type FaceId, type Mat, type Turn } from './cube';

/**
 * Le cube de la story, en CSS 3D, et la caméra qui le filme.
 *
 * Géométrie : le cube est centré dans la carte (405 × 720). La caméra est
 * une transformation 2D (déplacement + zoom) appliquée par-dessus la
 * perspective : pour plonger dans une case, on la grossit jusqu'à ce
 * qu'elle couvre toute la carte, et la carte prend le relais.
 */

/** Le cube de la story, pour l'intro et le récap qui le montrent. */
export const CubeLayoutCtx = createContext<CubeLayout | null>(null);

/** Côté d'une face, joint et taille d'une case, en px de carte. */
export const FACE = 220;
const GAP = 7;
const CELL = (FACE - 4 * GAP) / 3;
const PITCH = CELL + GAP;
const FACE_RADIUS = 18;
const STICKER_RADIUS = 11;
const PERSPECTIVE = 900;
/** Agrandissement de la face avant par la perspective (elle est à FACE / 2 devant le centre). */
const NEAR = PERSPECTIVE / (PERSPECTIVE - FACE / 2);
/** Relief des cases (reflet en haut, ombre en bas), repris par la grille du récap. */
export const STICKER_SHADOW = 'inset 0 2px 0 rgba(255,255,255,.3), inset 0 -3px 0 rgba(0,0,0,.16)';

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

/** Caméra qui pose la face avant exactement sur un carré de la carte (la grille du récap). */
export function faceCamera(square: { cx: number; cy: number; size: number }): Camera {
  return { x: square.cx - CARD_W / 2, y: square.cy - CARD_H / 2, s: square.size / (FACE * NEAR) };
}

/** Joint, arrondis d'une grille de côté `size` qui reproduit une face vue de face. */
export function faceGeometry(size: number) {
  const k = size / (FACE * NEAR);
  return { gap: GAP * NEAR * k, radius: FACE_RADIUS * NEAR * k, stickerRadius: STICKER_RADIUS * NEAR * k };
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
  tiltX: MotionValue<number>;
  tiltY: MotionValue<number>;
  /** Avancement du quart de tour vers la face suivante, de 0 à 1. */
  turn: MotionValue<number>;
}

/**
 * Le cube dans l'orientation `base`, tournant de `turn` (quart de tour autour
 * d'un axe de l'écran) au fil de `m.turn`, incliné de `m.tilt`.
 */
export function CubeScene({ layout, base, turn, m }: { layout: CubeLayout; base: Mat; turn: Turn | null; m: CubeMotion }) {
  const transform = useTransform(() => {
    const quarter = turn ? `rotate${turn.axis.toUpperCase()}(${turn.deg * m.turn.get()}deg) ` : '';
    return `rotateX(${m.tiltX.get()}deg) rotateY(${m.tiltY.get()}deg) ${quarter}${matrix3d(base)}`;
  });
  return (
    <motion.div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ x: m.camX, y: m.camY, scale: m.camS, transformOrigin: '50% 50%' }}>
      <div className="absolute inset-0" style={{ perspective: PERSPECTIVE, perspectiveOrigin: '50% 50%' }}>
        <motion.div
          className="absolute"
          style={{ left: (CARD_W - FACE) / 2, top: (CARD_H - FACE) / 2, width: FACE, height: FACE, transformStyle: 'preserve-3d', transform }}
        >
          {(Object.keys(FACE_TRANSFORM) as FaceId[]).map((f) => (
            <Face key={f} colors={layout.local[f]} transform={`${matrix3d(FACE_TRANSFORM[f])} translateZ(${FACE / 2}px)`} />
          ))}
        </motion.div>
      </div>
    </motion.div>
  );
}

function Face({ colors, transform }: { colors: string[]; transform: string }) {
  return (
    <div className="absolute inset-0 grid grid-cols-3 bg-[#050507] backface-hidden" style={{ transform, padding: GAP, gap: GAP, borderRadius: FACE_RADIUS }}>
      {colors.map((c, i) => (
        <div key={i} style={{ background: c, boxShadow: STICKER_SHADOW, borderRadius: STICKER_RADIUS }} />
      ))}
    </div>
  );
}

/** Cube immobile (l'intro) : mêmes réglages que la scène, pour un passage sans saut. */
export function useStillCube(camera: Camera, tilt: { x: number; y: number }): CubeMotion {
  return {
    camX: useMotionValue(camera.x),
    camY: useMotionValue(camera.y),
    camS: useMotionValue(camera.s),
    tiltX: useMotionValue(tilt.x),
    tiltY: useMotionValue(tilt.y),
    turn: useMotionValue(0),
  };
}

export { IDENTITY };
