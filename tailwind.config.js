/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#F4F5F7',
        line: '#E5E7EB',
        divider: '#F3F4F6',
        ink: '#111827',
        sub: '#6B7280',
        ok: '#10B981',
        okbg: '#ECFDF5',
        warn: '#F59E0B',
        warnbg: '#FFFBEB',
        bad: '#EF4444',
        badbg: '#FEF2F2',
        focus: '#3B82F6',
        focusbg: '#EFF6FF',
      },
      boxShadow: {
        card: '0 1px 2px rgba(0,0,0,0.03)',
      },
    },
  },
  plugins: [],
}
