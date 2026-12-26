import { describe, expect, it } from '@jest/globals';
import { circleColors, colors } from '@/constants/theme';
import { personColor } from '../people';

describe('personColor', () => {
  const members = Array.from({ length: 7 }, (_, i) => ({ id: `u${i}` }));

  it('gives the first six people different colors, then starts over', () => {
    const picked = members.map((m) => personColor(members, m.id));
    expect(new Set(picked.slice(0, 6)).size).toBe(6);
    expect(picked[6]).toBe(circleColors[0]);
  });

  it('is gray for someone who left', () => {
    expect(personColor(members, 'gone')).toBe(colors.line);
    expect(personColor(members, null)).toBe(colors.line);
  });
});
