/**
 * Colours for trend states. The shared theme has no good or bad colours, so they live
 * here, with a light and a dark value. Contrast is at least 4.5:1 on the card colours
 * (#F0F0F3 light, #212225 dark). Colour is never the only signal: text and arrow show too.
 */

import type { Trend } from '@/domain/averages';

export const TrendColors = {
  light: {
    improving: '#1B6E3A',
    worsening: '#B3261E',
  },
  dark: {
    improving: '#5FD38A',
    worsening: '#FF8A80',
  },
} as const;

/** A colour for improving or worsening, or null to use the theme's secondary text colour. */
export function trendColor(scheme: 'light' | 'dark', value: Trend): string | null {
  if (value === 'improving' || value === 'worsening') return TrendColors[scheme][value];
  return null;
}
