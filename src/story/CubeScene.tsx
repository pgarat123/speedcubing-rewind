import { motion, useMotionValue, useTransform, type MotionValue } from 'motion/react';
import { createContext, useContext } from 'react';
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

/**
 * Résolution du cube : il est dessiné RES fois plus grand puis réduit par la
 * caméra. Plongé dans une case (zoom × 10 environ), il reste net ; le mode
 * léger le dessine à taille réelle.
 */
export const CubeResCtx = createContext(3);

/** Côté d'une face, joint et taille d'une case, en px de carte (avant RES). */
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

/** Une caméra réglée pour un cube à taille réelle, pour un cube dessiné `res` fois plus grand. */
export const atRes = (c: Camera, res: number): Camera => ({ x: c.x, y: c.y, s: c.s / res });

/** Caméra plongée dans une case de la face avant : la case couvre toute la carte. */
export function coverCamera(slot: number, res = 1): Camera {
  const dx = ((slot % 3) - 1) * PITCH * NEAR;
  const dy = (Math.floor(slot / 3) - 1) * PITCH * NEAR;
  // Un peu plus que la hauteur : les coins arrondis de la case restent hors champ.
  const s = (Math.max(CARD_W, CARD_H) / (CELL * NEAR)) * 1.15;
  return atRes({ x: -s * dx, y: -s * dy, s }, res);
}

/** Caméra qui pose la face avant exactement sur un carré de la carte (la grille du récap). */
export function faceCamera(square: { cx: number; cy: number; size: number }, res = 1): Camera {
  return atRes({ x: square.cx - CARD_W / 2, y: square.cy - CARD_H / 2, s: square.size / (FACE * NEAR) }, res);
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
  const res = useContext(CubeResCtx);
  const face = FACE * res;
  const transform = useTransform(() => {
    const quarter = turn ? `rotate${turn.axis.toUpperCase()}(${turn.deg * m.turn.get()}deg) ` : '';
    return `rotateX(${m.tiltX.get()}deg) rotateY(${m.tiltY.get()}deg) ${quarter}${matrix3d(base)}`;
  });
  return (
    <motion.div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ x: m.camX, y: m.camY, scale: m.camS, transformOrigin: '50% 50%' }}>
      <div className="absolute inset-0" style={{ perspective: PERSPECTIVE * res, perspectiveOrigin: '50% 50%' }}>
        <motion.div
          className="absolute"
          style={{ left: (CARD_W - face) / 2, top: (CARD_H - face) / 2, width: face, height: face, transformStyle: 'preserve-3d', transform }}
        >
          {(Object.keys(FACE_TRANSFORM) as FaceId[]).map((f) => (
            <Face key={f} res={res} colors={layout.local[f]} transform={`${matrix3d(FACE_TRANSFORM[f])} translateZ(${face / 2}px)`} />
          ))}
        </motion.div>
      </div>
    </motion.div>
  );
}

function Face({ colors, transform, res }: { colors: string[]; transform: string; res: number }) {
  const shadow = `inset 0 ${2 * res}px 0 rgba(255,255,255,.3), inset 0 ${-3 * res}px 0 rgba(0,0,0,.16)`;
  return (
    <div className="absolute inset-0 grid grid-cols-3 bg-[#050507] backface-hidden" style={{ transform, padding: GAP * res, gap: GAP * res, borderRadius: FACE_RADIUS * res }}>
      {colors.map((c, i) => (
        <div key={i} style={{ background: c, boxShadow: shadow, borderRadius: STICKER_RADIUS * res }} />
      ))}
    </div>
  );
}

/** Cube immobile (l'intro) : mêmes réglages que la scène, pour un passage sans saut. */
export function useStillCube(cam: Camera, tilt: { x: number; y: number }): CubeMotion {
  const camera = atRes(cam, useContext(CubeResCtx));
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
