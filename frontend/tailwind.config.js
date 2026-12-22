/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#EEF2F8',
          100: '#D6DFEE',
          200: '#AEBFDC',
          300: '#7D97C2',
          400: '#4E6EA2',
          500: '#2E4C80',
          600: '#203761',
          700: '#17294A',
          800: '#101B35',
          900: '#0A1224',
          950: '#060B17',
        },
        emergency: {
          50: '#FEF2F2',
          100: '#FEE2E2',
          200: '#FECACA',
          400: '#F16E72',
          500: '#E5484D',
          600: '#CC3237',
          700: '#A8262A',
        },
        teal: {
          50: '#EFFCF9',
          100: '#CCF6EE',
          200: '#99ECE0',
          400: '#35CFC0',
          500: '#16B8A6',
          600: '#0F9486',
          700: '#0E756B',
        },
        canvas: '#F5F7FA',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 3px rgba(16, 27, 53, 0.06), 0 1px 2px rgba(16, 27, 53, 0.04)',
        elevated: '0 10px 30px -10px rgba(16, 27, 53, 0.14), 0 4px 10px -4px rgba(16, 27, 53, 0.06)',
      },
    },
  },
  plugins: [],
};
