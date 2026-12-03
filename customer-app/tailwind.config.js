/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: { canvas: '#f7f8f2', ink: '#223c35', brand: '#315b43', muted: '#65756b', line: '#dfe5da', soft: '#edf1e4', accent: '#d5ef9d' },
      fontFamily: { sans: ['Manrope', 'ui-sans-serif', 'system-ui', 'sans-serif'], serif: ['Georgia', 'serif'] },
    },
  },
  plugins: [],
};
