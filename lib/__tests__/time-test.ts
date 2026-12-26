import { describe, expect, it } from '@jest/globals';
import { timeAgo } from '../time';

describe('timeAgo', () => {
  const now = new Date(2026, 5, 15, 12);
  const ago = (minutes: number) => timeAgo(new Date(now.getTime() - minutes * 60_000), now);

  it('gets less exact as things get older', () => {
    expect(ago(0.5)).toBe('now');
    expect(ago(59)).toBe('59m');
    expect(ago(60)).toBe('1h');
    expect(ago(60 * 24)).toBe('1d');
    expect(ago(60 * 24 * 7)).toMatch(/8/);
  });

  it("says now when the phone's clock is behind", () => {
    expect(ago(-5)).toBe('now');
  });
});
