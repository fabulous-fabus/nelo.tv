export default {
  content: [
    './index.html',
    './src/**/*.{js,jsx}'
  ],
  theme: {
    extend: {
      colors: {
        dark: {
          bg: '#0f0f0f',
          surface: '#1a1a1a',
          border: '#333333'
        },
        accent: {
          primary: '#00B4D8',
          warning: '#FF6B35',
          success: '#10b981',
          error: '#ef4444'
        }
      }
    }
  },
  plugins: []
};
