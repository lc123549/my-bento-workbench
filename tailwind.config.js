/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: 'var(--surface-subtle)',
        surface: 'var(--glass-bg-elevated)',
        line: 'var(--glass-border-subtle)',
        divider: 'var(--divider)',
        ink: 'var(--text-primary)',
        sub: 'var(--text-secondary)',
        ok: 'var(--ok)',
        okbg: 'var(--emerald-soft)',
        okfg: 'var(--emerald-text)',
        warn: 'var(--amber)',
        warnbg: 'var(--amber-soft)',
        warnfg: 'var(--amber-text)',
        bad: 'var(--rose)',
        badbg: 'var(--rose-soft)',
        badfg: 'var(--rose-text)',
        focus: 'var(--blue)',
        focusbg: 'var(--blue-soft)',
        focusfg: 'var(--blue-text)',
        accent: 'var(--accent)',
      },
      boxShadow: {
        card: 'var(--glass-shadow)',
        pop: 'var(--glass-shadow-pop)',
      },
    },
  },
  plugins: [],
}
