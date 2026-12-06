import { describe, expect, it } from 'vitest';
import { detectPuzzle, inferSessionPuzzle } from '../src/lib/timer/scramble';

// Scrambles tirés de vrais exports csTimer et CubeTime.
const S = {
  '222': 'U2 R2 U\' R U R\' F R2 F R U\'',
  '333': 'B D2 F L2 F2 D2 L2 R\' U2 L2 D2 F R U B L D B2',
  '333bf': 'D\' R2 B2 D\' L2 B L F2 R2 U2 B\' L\' U2 R B2 L F2 B2 Rw\' Uw2',
  '444': "B' L' Uw' Fw2 D' F' L2 R' Fw2 L' R2 Uw2 R' Fw' Uw2 Fw B2 F' D' L2 Fw2 Uw' L2 B Fw2 L2 Fw Uw' F2 Uw U' R U2 Fw' U L R B Rw F",
  '666': "3Fw2 Dw2 Fw' Rw' 3Uw2 Fw Uw Dw2 3Rw2 Bw' Lw2 L' R B2 Uw Rw 3Fw 3Uw D' Fw Bw' D' 3Uw2 R Uw' Dw2 F' Fw2 Bw' 3Uw 3Rw2 R Rw' B 3Uw 3Rw' B2 U' F U L2 D U B' 3Rw Uw' D2 3Uw2 F2 R2 Fw' F2 3Uw' U2 3Fw' 3Uw' Fw Lw 3Fw' U' 3Rw 3Fw2 Lw' 3Uw' 3Rw2 Dw' Fw' F2 U' F R2 Lw' Fw' Uw' B 3Fw2 Fw2 3Uw Rw2 Dw'",
  clock: 'UR2+ DR2+ DL1- UL1- U5- R4- D3- L2+ ALL0+ y2 U2- R4+ D3- L5- ALL2+ DR DL',
  minx: "R-- D-- R++ D-- R-- D++ R-- D-- R-- D-- U' R++ D-- R-- D-- R++ D-- R-- D-- R++ D++ U",
  sq1: '(1,0) / (-3,0) / (2,-1) / (0,3) /',
  pyram: "U L' B R' U' L B' U' l' r b'",
  skewb: "R L' U B' R' L U' B",
} as const;

describe('detectPuzzle', () => {
  for (const [event, scramble] of Object.entries(S)) {
    it(`reconnaît ${event}`, () => expect(detectPuzzle(scramble)).toBe(event));
  }
  it('ne devine pas sur un texte qui n\'est pas un scramble', () => {
    expect(detectPuzzle('')).toBeNull();
    expect(detectPuzzle('bonjour tout le monde')).toBeNull();
    expect(detectPuzzle(undefined)).toBeNull();
  });
});

describe('inferSessionPuzzle', () => {
  it('vote sur les scrambles de la session', () => {
    expect(inferSessionPuzzle([S['222'], S['222'], S['333'], S['222'], undefined])).toBe('222');
  });
  it('ne tranche pas sans majorité nette', () => {
    expect(inferSessionPuzzle([S['222'], S['333']])).toBeNull();
    expect(inferSessionPuzzle([])).toBeNull();
  });
});
