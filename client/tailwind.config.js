/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        felt: '#0d5c2e',
        'felt-dark': '#0a4522',
        'felt-light': '#117a3f',
        gold: '#d4a843',
        'gold-dark': '#b8922e',
      },
    },
  },
  plugins: [],
};
