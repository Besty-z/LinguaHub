/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eef4ff',
          100: '#dbe6ff',
          500: '#3b6fe0',
          600: '#2b56c4',
          700: '#2144a0',
        },
      },
    },
  },
  plugins: [],
}
