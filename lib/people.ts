import { circleColors, colors } from '@/constants/theme';

/**
 * The circle color for someone in the group. Members are listed in the order
 * they joined, so the first six people all get a different one. Someone who
 * left turns gray.
 */
export function personColor(members: { id: string }[], uid?: string | null): string {
  const index = members.findIndex((m) => m.id === uid);
  return index === -1 ? colors.line : circleColors[index % circleColors.length];
}
