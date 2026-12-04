/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: '#071B35',
        gold: '#C9971A',
        'gold-dark': '#9B7414',
        'gold-soft': '#FFF7DF',
      },
      boxShadow: {
        card: '0 8px 24px rgba(7, 27, 53, 0.06)',
      },
      fontFamily: {
        display: ['var(--font-display)', 'system-ui', 'sans-serif'],
        body: ['var(--font-body)', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
