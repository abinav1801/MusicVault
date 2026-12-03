/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        spotify: {
          base: '#121212',
          surface: '#181818',
          card: '#181818',
          cardHover: '#282828',
          elevated: '#242424',
          highlight: '#2a2a2a',
          green: '#1db954',
          greenHover: '#1ed760',
          subtext: '#b3b3b3',
          border: '#282828'
        }
      },
      fontFamily: {
        sans: ['Circular', 'Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif']
      }
    },
  },
  plugins: [],
}
