/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui'],
        serif: ['"Instrument Serif"', 'ui-serif', 'Georgia'],
        mono: ['"JetBrains Mono"', 'ui-monospace'],
      },
      colors: {
        paper: '#FAFAF7',
        ink: '#0A0A0B',
        mute: '#6B6B6E',
        hair: '#E6E4DD',
        card: '#FFFFFF',
      },
    },
  },
  plugins: [],
};
