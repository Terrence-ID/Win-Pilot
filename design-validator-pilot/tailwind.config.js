/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        forest: {
          950: '#05120d',
          900: '#081c13',
          850: '#0a2318',
          800: '#0d2c1e',
          700: '#123d29',
          600: '#1a5236',
          500: '#256b47',
        },
        gold: {
          50: '#fdf8e7',
          100: '#f7edc2',
          200: '#efdb8a',
          300: '#e4c559',
          400: '#d4ae37',
          500: '#b8932a',
          600: '#8e6f1f',
          700: '#6b5217',
        },
        ink: {
          50: '#f5f2e8',
          100: '#d8d1b8',
          200: '#a39c82',
        },
      },
      fontFamily: {
        display: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        sans: ['"Inter Tight"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        'gold-glow': '0 0 24px -4px rgba(212, 174, 55, 0.35)',
        'deep': '0 20px 60px -20px rgba(0, 0, 0, 0.7)',
      },
      backgroundImage: {
        'noise':
          "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85'/%3E%3CfeColorMatrix values='0 0 0 0 0.08 0 0 0 0 0.14 0 0 0 0 0.1 0 0 0 0.35 0'/%3E%3C/filter%3E%3Crect width='200' height='200' filter='url(%23n)'/%3E%3C/svg%3E\")",
      },
    },
  },
  plugins: [],
};
