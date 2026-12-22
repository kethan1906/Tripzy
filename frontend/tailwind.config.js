/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  // Built from a prop in components/ui, so Tailwind cannot see it in the source.
  safelist: ['btn-danger'],
  theme: {
    extend: {
      colors: { ink: 'var(--ink)', paper: 'var(--paper)', panel: 'var(--panel)', pop: 'var(--pop)', zap: 'var(--zap)' },
      fontFamily: {
        display: ['"Bowlby One"', '"Arial Black"', '"Helvetica Neue"', 'sans-serif'],
        body: ['"Atkinson Hyperlegible"', 'system-ui', '-apple-system', '"Segoe UI"', 'Roboto', 'sans-serif'],
      },
    },
  },
}
