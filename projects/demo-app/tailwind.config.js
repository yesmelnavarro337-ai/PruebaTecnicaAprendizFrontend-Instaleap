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
        display: ['Orbitron', 'sans-serif'],
        sans: ['"Space Grotesk"', 'sans-serif'],
      },
      colors: {
        'demo-purple': 'rgb(var(--demo-purple-accent) / <alpha-value>)',
      },
      boxShadow: {
        'portal-glow': 'var(--demo-portal-glow)',
      },
    },
  },
  plugins: [],
};
