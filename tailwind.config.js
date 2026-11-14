/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        oat: '#F9F8F6',
        ivory: '#FFFFFF',
        ink: '#1A1A1A',
        camel: {
          DEFAULT: '#C5A880',
          deep: '#A8895F',
          light: '#E9DCC6',
          faint: '#F3EAD9',
        },
        mist: {
          DEFAULT: '#7B9EA8',
          faint: '#EEF3F4',
        },
        apricot: {
          DEFAULT: '#E59866',
          faint: '#FBF0E7',
        },
        hairline: '#ECEAE6',
        smoke: '#8A867F',
      },
      fontFamily: {
        display: ['"Playfair Display"', '"Noto Serif SC"', 'Georgia', 'serif'],
        body: ['Inter', '"Noto Sans SC"', '"PingFang SC"', '"Microsoft YaHei"', 'system-ui', 'sans-serif'],
      },
      letterSpacing: {
        tightest: '-0.035em',
        widest2: '0.28em',
      },
      opacity: {
        12: '0.12',
        92: '0.92',
      },
      boxShadow: {
        card: '0 1px 2px rgba(26,26,26,0.04), 0 8px 32px rgba(26,26,26,0.06)',
        lift: '0 2px 6px rgba(26,26,26,0.06), 0 16px 48px rgba(26,26,26,0.12)',
        insetline: 'inset 0 0 0 1px #ECEAE6',
      },
      borderRadius: {
        card: '20px',
      },
    },
  },
  plugins: [],
};
