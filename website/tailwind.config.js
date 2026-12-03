/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: { canvas: '#f7f5ef', ink: '#292824', brand: '#6b7645', muted: '#727166', line: '#dedbd1', accent: '#dce5b7', dark: '#252a23' },
      fontFamily: { sans: ['Manrope', 'ui-sans-serif', 'system-ui', 'sans-serif'], serif: ['Georgia', 'serif'] },
    },
  },
  plugins: [],
};
