/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: '#060D1A',
        charcoal: '#111927',
        navy: {
          DEFAULT: '#0B1B36',
          950: '#040A14',
          900: '#060F20',
          800: '#0B1B36',
          700: '#132B52',
          600: '#1D3E73',
        },
        gold: {
          DEFAULT: '#D9AF35',
          light: '#F6E3A1',
          mid: '#E2BC4B',
          dark: '#9E7412',
          soft: '#FDF7E3',
        },
        'gold-dark': '#9E7412',
        'gold-soft': '#FDF7E3',
      },
      boxShadow: {
        card: '0 1px 2px rgba(6, 13, 26, 0.04), 0 12px 32px -16px rgba(6, 13, 26, 0.14)',
        'card-hover': '0 8px 24px -8px rgba(6, 13, 26, 0.14), 0 22px 44px -20px rgba(6, 13, 26, 0.22)',
        luxury: '0 24px 60px -20px rgba(4, 10, 20, 0.65)',
        gold: '0 10px 28px -8px rgba(217, 175, 53, 0.5)',
      },
      fontFamily: {
        display: ['var(--font-display)', 'system-ui', 'sans-serif'],
        body: ['var(--font-body)', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
