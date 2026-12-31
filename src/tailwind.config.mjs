/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{astro,html,js,jsx,md,mdx,svelte,ts,tsx,vue}'],
  theme: {
    extend: {
      colors: {
        // Weathered slate, off-white and gold
        'dnd-bg': '#232b34',
        'dnd-bg-secondary': '#2d3742',
        'dnd-primary': '#ecc663',
        'dnd-secondary': '#fbb3a5', // light enough to read as text on slate
        'dnd-accent': '#b3dda4',
        'dnd-text': '#f6f2ea',
        'dnd-text-muted': '#dcd9d2',
        'dnd-border': '#4f5b68',
        // Theaters
        'theater-pass': '#b7d0e2',
        'theater-wall': '#d8c8ae',
        'theater-east': '#f0b987',
        'theater-west': '#c6bdec',
        // Theaters from Part One (used by the /golden-sword archive)
        'theater-assault': '#ecb78d',
        'theater-siege': '#c8cdd3',
        'theater-portals': '#cfbaf0',
        'theater-air': '#a3cff9',
      },
      fontFamily: {
        display: ['Cinzel', 'serif'],
        body: ['Source Sans Pro', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
