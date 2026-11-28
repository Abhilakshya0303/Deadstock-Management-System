/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        industrial: {
          charcoal: '#171916',
          surface: '#1E211D',
          elevated: '#282C26',
          border: '#383E36',
          'border-subtle': '#2B3029',
          olive: '#737B55',
          'olive-light': '#8A9467',
          green: '#A4AE78',
          'green-light': '#BCC78E',
          offwhite: '#F3F1E9',
          concrete: '#D9D9D0',
          'concrete-dark': '#8E9187',
          orange: '#C77A45',
          'orange-light': '#DE8C53',
          red: '#B84A39',
          yellow: '#D4A343'
        }
      },
      fontFamily: {
        display: ['"Chakra Petch"', 'sans-serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace']
      },
      backgroundImage: {
        'grid-pattern': "radial-gradient(rgba(164, 174, 120, 0.08) 1px, transparent 1px)",
        'dots-pattern': "radial-gradient(rgba(217, 217, 208, 0.07) 1px, transparent 1px)",
        'hazard-stripes': "repeating-linear-gradient(45deg, #171916, #171916 10px, #C77A45 10px, #C77A45 20px)"
      }
    },
  },
  plugins: [],
}
