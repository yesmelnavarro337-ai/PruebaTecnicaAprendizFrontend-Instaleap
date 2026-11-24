const path = require('node:path');

/** @type {import('tailwindcss').Config} */
module.exports = {
  presets: [require(path.join(__dirname, '../ui-lib/tailwind-preset.cjs'))],
  content: [
    path.join(__dirname, 'src/**/*.{html,ts}'),
    path.join(__dirname, '..', 'ui-lib', 'src', '**/*.{html,ts}'),
  ],
  theme: {
    extend: {
      fontFamily: {
        display: ['Bangers', 'sans-serif'],
        sans: ['"Space Grotesk"', 'sans-serif'],
      },
      colors: {
        'demo-glow': 'rgb(182 243 75 / <alpha-value>)',
        'demo-cyan': 'rgb(68 217 230 / <alpha-value>)',
      },
      boxShadow: {
        'portal-glow': 'var(--demo-portal-glow)',
        'cyan-glow': 'var(--demo-cyan-glow)',
      },
    },
  },
  plugins: [],
};
