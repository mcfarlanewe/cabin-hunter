/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        cabin: {
          50:  '#fdf8f0',
          100: '#faefd9',
          200: '#f4dab2',
          300: '#ecc07f',
          400: '#e3a14c',
          500: '#d9832a',
          600: '#c06a1f',
          700: '#9f521b',
          800: '#80421d',
          900: '#68371a',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
