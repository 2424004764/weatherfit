/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // 页面与文字
        page: '#F5F7FA', // 页面底色(浅灰蓝,国内 App 通用)
        ink: '#182129', // 主文字(近黑带蓝)
        line: '#E8EDF4', // 分隔线/描边
        // 品牌天气蓝(渐变主色)
        brand: {
          DEFAULT: '#2F7CF6',
          deep: '#1C5FD8',
          light: '#8AB4FF',
          faint: '#EAF2FE',
        },
        // 主 CTA 橙
        orange: {
          DEFAULT: '#FF7A00',
          deep: '#F26000',
          faint: '#FFF3E5',
        },
        // 热感/警示红
        coral: {
          DEFAULT: '#FF4D5E',
          faint: '#FFEDEF',
        },
        // 温感带辅助色
        sun: {
          DEFAULT: '#FFB300',
          faint: '#FFF6DE',
        },
        mint: {
          DEFAULT: '#00B578',
          faint: '#E4F8F0',
        },
      },
      fontFamily: {
        display: [
          'system-ui',
          '-apple-system',
          '"PingFang SC"',
          '"HarmonyOS Sans SC"',
          '"MiSans"',
          '"Microsoft YaHei"',
          'sans-serif',
        ],
        body: [
          'system-ui',
          '-apple-system',
          '"PingFang SC"',
          '"HarmonyOS Sans SC"',
          '"MiSans"',
          '"Microsoft YaHei"',
          'sans-serif',
        ],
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
        card: '0 4px 20px rgba(23, 43, 88, 0.06)',
        lift: '0 8px 28px rgba(23, 43, 88, 0.12)',
        brand: '0 8px 24px rgba(47, 124, 246, 0.35)',
        hot: '0 8px 24px rgba(255, 122, 0, 0.32)',
      },
      borderRadius: {
        card: '16px',
      },
    },
  },
  plugins: [],
};
