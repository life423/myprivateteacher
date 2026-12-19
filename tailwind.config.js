import { TILE_COLORS } from './shared/tileColors.js';

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      // The public site's design tokens (home page, header, footer). Each color has one job:
      // action is only for the main thing to do next; mark highlights what matters in the
      // content; good means free or included; tint and deep are section backgrounds.
      colors: {
        action: { DEFAULT: '#7c3aed', hover: '#6d28d9' },
        ink: '#0f172a',
        tint: '#f5f3ff',
        deep: { DEFAULT: '#1e1240', text: '#d9d2f3', muted: '#b9aee6' },
        mark: { DEFAULT: '#fde68a', ink: '#78350f' },
        // Green matches the games' "right" feedback (emerald), so it always means yes / included.
        good: { DEFAULT: '#047857', soft: '#d1fae5', light: '#a7f3d0' },
        // The lesson desk: warm paper behind the hero, with faint dots like a whiteboard.
        paper: { DEFAULT: '#fffdf8', dot: '#e9e4d8', edge: '#e7e2d6' },
        // Letter tiles by sound type, from the app itself.
        tile: {
          vowel: TILE_COLORS.vowel.fill,
          'vowel-edge': TILE_COLORS.vowel.edge,
          consonant: TILE_COLORS.consonant.fill,
          'consonant-edge': TILE_COLORS.consonant.edge,
          team: TILE_COLORS.team.fill,
          'team-edge': TILE_COLORS.team.edge,
        },
      },
      fontFamily: {
        head: ['"Lexend Variable"', '"Lexend Fallback"', 'ui-sans-serif', 'system-ui', '-apple-system', '"Segoe UI"', 'sans-serif'],
      },
      // One type scale: fluid at the top so headings grow with the screen, not per device.
      fontSize: {
        display: ['clamp(2.25rem, 2.4vw + 1.375rem, 3.5rem)', { lineHeight: '1.05', letterSpacing: '-0.02em' }],
        title: ['clamp(1.75rem, 2vw + 1.125rem, 2.5rem)', { lineHeight: '1.1', letterSpacing: '-0.02em' }],
        card: ['clamp(1.375rem, 1vw + 1rem, 1.625rem)', { lineHeight: '1.2', letterSpacing: '-0.01em' }],
      },
      // Every section shares one top and bottom padding.
      spacing: {
        section: 'clamp(4rem, 5vw + 2.5rem, 7rem)',
      },
      keyframes: {
        pop: {
          '0%': { transform: 'scale(0.6)', opacity: '0' },
          '70%': { transform: 'scale(1.06)', opacity: '1' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
      },
      animation: {
        pop: 'pop 400ms ease-out both',
      },
    },
  },
  plugins: [],
};
