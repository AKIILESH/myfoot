/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Outfit', 'Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        pitch: {
          950: '#050a14',
          900: '#080f1e',
          800: '#0a1223',
          700: '#0c1526',
        },
        // Use 'emerald' namespace to avoid clashing with Tailwind's built-in 'green'
        neon: '#00e676',
        'neon-dark': '#00b359',
        gold: {
          DEFAULT: '#ffc107',
          dark: '#e6a800',
        },
        crimson: '#ff4060',
        cobalt: '#2979ff',
      },
      opacity: {
        '3': '0.03',
        '7': '0.07',
        '8': '0.08',
        '12': '0.12',
        '15': '0.15',
      },
      animation: {
        'spin-slow':     'spin 8s linear infinite',
        'pulse-dot':     'dotPulse 1.5s ease-in-out infinite',
        'badge-pulse':   'badgePulse 3s ease-in-out infinite',
        'modal-slide':   'modalSlide 0.3s cubic-bezier(0.2,0.8,0.2,1) both',
        'live-pulse':    'livePulse 1.5s ease-in-out infinite',
        'trophy-bounce': 'trophyBounce 1s ease-in-out infinite',
        'orb-float':     'orbFloat 14s ease-in-out infinite',
      },
      keyframes: {
        dotPulse: {
          '0%,100%': { transform: 'scale(1)', opacity: '1' },
          '50%':     { transform: 'scale(1.4)', opacity: '0.7' },
        },
        badgePulse: {
          '0%,100%': { borderColor: 'rgba(0,230,118,0.2)' },
          '50%':     { borderColor: 'rgba(0,230,118,0.4)' },
        },
        modalSlide: {
          from: { opacity: '0', transform: 'translateY(20px) scale(0.97)' },
          to:   { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        livePulse: {
          '0%,100%': { opacity: '1', transform: 'scale(1)' },
          '50%':     { opacity: '0.6', transform: 'scale(0.8)' },
        },
        trophyBounce: {
          '0%,100%': { transform: 'translateY(0)' },
          '50%':     { transform: 'translateY(-10px)' },
        },
        orbFloat: {
          '0%,100%': { transform: 'translate(0,0) scale(1)' },
          '33%':     { transform: 'translate(30px,-20px) scale(1.05)' },
          '66%':     { transform: 'translate(-20px,15px) scale(0.97)' },
        },
      },
    },
  },
  plugins: [],
}
