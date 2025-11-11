/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{ts,tsx,js,jsx}',
  ],
  theme: {
    extend: {
      colors: {
        background: '#090B12',
        surface: '#111624',
        surfaceMuted: '#1B2338',
        accent: '#5C6CFF',
        accentMuted: '#8592FF',
        success: '#3BD671',
        danger: '#FF6B6B',
        warning: '#FFC860',
      },
      fontFamily: {
        sans: ['"Inter", "Segoe UI", sans-serif'],
        mono: ['"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace'],
      },
      boxShadow: {
        panel: '0 20px 40px -24px rgba(4, 11, 24, 0.7)',
      },
      keyframes: {
        pulseGlow: {
          '0%, 100%': { boxShadow: '0 0 0 0 rgba(92, 108, 255, 0.35)' },
          '50%': { boxShadow: '0 0 0 12px rgba(92, 108, 255, 0)' },
        },
      },
      animation: {
        'pulse-glow': 'pulseGlow 3s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}

