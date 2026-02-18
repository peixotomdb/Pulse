/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.tsx'
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: 'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont',
      },
      fontSize: {
        sm: ['13px', '18px'],
      },
      borderRadius: {
        DEFAULT: '10px',
        sm: '5px',
        xl: '14px',
        '2xl': '18px',
      },
      borderColor: {
        DEFAULT: 'rgba(255, 255, 255, 0.1)'
      },
      animation: {
        'pulse-soft': 'pulse-soft 2.4s ease-in-out infinite',
      },
      keyframes: {
        'pulse-soft': {
          '0%, 100%': { opacity: '0.2', transform: 'scale(1)' },
          '50%': { opacity: '0.5', transform: 'scale(1.4)' },
        },
      },
    },
  },
  plugins: [],
}

