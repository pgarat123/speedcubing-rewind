import { describe, expect, it } from 'vitest';
import { distanceScale } from '../src/story/distance';

describe('distanceScale', () => {
  it('choisit le plus grand repère dépassé', () => {
    expect(distanceScale(16_366)).toEqual({ ref: 'atlantic', times: 2.8 });
    expect(distanceScale(4_200)).toEqual({ ref: 'europe', times: 1.1 });
    expect(distanceScale(1_981)).toEqual({ ref: 'berlin', times: 2.3 });
    expect(distanceScale(500)).toEqual({ ref: 'marathon', times: 12 });
    expect(distanceScale(90_000)).toEqual({ ref: 'earth', times: 2.2 });
    expect(distanceScale(400_000)).toEqual({ ref: 'moon', times: 1 });
  });
  it('ne compare rien sous un marathon', () => {
    expect(distanceScale(20)).toBeNull();
  });
});
