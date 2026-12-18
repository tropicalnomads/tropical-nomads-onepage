import type { Config } from 'tailwindcss';
import { palette } from './src/theme/palette';

export default {
  content: ['./app/**/*.{ts,tsx}', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ozora: {
          navy: palette.brand.navy,
          green: palette.brand.green,
          yellow: palette.brand.yellow,
          coral: palette.brand.coral,
          turquoise: palette.brand.turquoise,
          pink: palette.brand.pink,
          cream: palette.brand.cream,
          ink: palette.brand.ink,
        },
      },
      fontFamily: { sans: ['"Outfit Variable"', 'Outfit', 'system-ui', 'sans-serif'] },
    },
  },
  plugins: [],
} satisfies Config;
