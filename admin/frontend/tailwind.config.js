/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        'dark-bg': '#0f0f0f',
        'dark-surface': '#1a1a1a',
        'dark-border': '#2a2a2a',
        'accent': '#00B4D8',
        'accent-hover': '#0090b0',
        'warning': '#FF6B35',
        'success': '#22c55e',
        'danger': '#ef4444'
      }
    }
  },
  plugins: []
};
