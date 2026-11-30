/** Series colours for the chart, each with a light and a dark value. The theme file has no chart colours. */

export const ChartColors = {
  light: {
    // Contrast against #ffffff: about 6.5:1 and 5:1.
    average7: '#0A58CA',
    average14: '#B45309',
    // Drawn at 70 % opacity: about 4:1 against #ffffff.
    runs: '#374151',
  },
  dark: {
    // Contrast against #000000: about 8:1 and 10:1.
    average7: '#6EA8FE',
    average14: '#F59E0B',
    // Drawn at 70 % opacity: about 7:1 against #000000.
    runs: '#D1D5DB',
  },
} as const;
