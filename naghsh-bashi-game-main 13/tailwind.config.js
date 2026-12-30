/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Vazirmatn Variable"', 'Vazirmatn', 'Tahoma', 'sans-serif'],
      },
      colors: {
        ink: '#1b1740',
        lapis: { DEFAULT: '#3a3fb8', dark: '#262a85', soft: '#e6e8ff' },
        saffron: { DEFAULT: '#ffb703', soft: '#fff1c2' },
        firuze: { DEFAULT: '#12b5a6', soft: '#d3f4ef' },
        anar: { DEFAULT: '#e63950', soft: '#ffdde2' },
        tile: '#f1f2ff',
      },
      boxShadow: {
        chunk: '4px 4px 0 0 #1b1740',
        'chunk-sm': '2px 2px 0 0 #1b1740',
        'chunk-lg': '6px 6px 0 0 #1b1740',
      },
    },
  },
  plugins: [],
}
