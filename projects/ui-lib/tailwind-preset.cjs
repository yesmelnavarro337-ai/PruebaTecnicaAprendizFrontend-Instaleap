const plugin = require('tailwindcss/plugin');

/** @type {import('tailwindcss').Config} */
module.exports = {
  theme: {
    extend: {
      colors: {
        surface: 'rgb(var(--ui-surface) / <alpha-value>)',
        'surface-muted': 'rgb(var(--ui-surface-muted) / <alpha-value>)',
        'on-surface': 'rgb(var(--ui-on-surface) / <alpha-value>)',
        'on-surface-muted': 'rgb(var(--ui-on-surface-muted) / <alpha-value>)',
        border: 'rgb(var(--ui-border) / <alpha-value>)',
        'border-muted': 'rgb(var(--ui-border-muted) / <alpha-value>)',
        'border-strong': 'rgb(var(--ui-border-strong) / <alpha-value>)',
        primary: 'rgb(var(--ui-primary) / <alpha-value>)',
        'primary-hover': 'rgb(var(--ui-primary-hover) / <alpha-value>)',
        'on-primary': 'rgb(var(--ui-on-primary) / <alpha-value>)',
        danger: 'rgb(var(--ui-danger) / <alpha-value>)',
        'danger-hover': 'rgb(var(--ui-danger-hover) / <alpha-value>)',
        'on-danger': 'rgb(var(--ui-on-danger) / <alpha-value>)',
        'danger-fg': 'rgb(var(--ui-danger-fg) / <alpha-value>)',
        accent: 'rgb(var(--ui-accent) / <alpha-value>)',
        ring: 'rgb(var(--ui-ring) / <alpha-value>)',
      },
    },
  },
  plugins: [
    plugin(function ({ addBase }) {
      addBase({
        ':root': {
          '--ui-surface': '255 255 255',
          '--ui-surface-muted': '241 245 249',
          '--ui-on-surface': '15 23 42',
          '--ui-on-surface-muted': '71 85 105',
          '--ui-border': '226 232 240',
          '--ui-border-muted': '241 245 249',
          '--ui-border-strong': '100 116 139',
          '--ui-primary': '6 95 70',
          '--ui-primary-hover': '4 78 57',
          '--ui-on-primary': '255 255 255',
          '--ui-danger': '220 38 38',
          '--ui-danger-hover': '185 28 28',
          '--ui-on-danger': '255 255 255',
          '--ui-danger-fg': '185 28 28',
          '--ui-accent': '8 145 178',
          '--ui-ring': '37 99 235',
        },
      });
    }),
  ],
};
