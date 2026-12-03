/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      screens: {
        'xs': '375px',
        'sm': '640px',
        'md': '768px',
        'lg': '1024px',
        'xl': '1280px',
        '2xl': '1536px',
        '3xl': '1920px',
      },
      colors: {
        pharma: {
          teal: '#008F91',
          dark: '#003F46',
          secondary: '#16B8B0',
          bg: '#F5FAFA',
          card: '#FFFFFF',
          text: '#172B35',
          muted: '#64748B',
          success: '#16A36A',
          warning: '#F59E0B',
          danger: '#EF4444',
          info: '#3984D6',
        }
      }
    },
  },
  plugins: [],
}
