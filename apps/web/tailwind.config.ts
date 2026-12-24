/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          900: '#0B1F3A',
          800: '#102A4C',
          700: '#173A66',
        },
        brand: {
          600: '#2563EB',
          700: '#1D4ED8',
          50: '#EFF6FF',
        },
      },
    },
  },
  plugins: [],
};
