// @ts-check
import { defineConfig } from 'astro/config';
import tailwind from '@astrojs/tailwind';
import sitemap from '@astrojs/sitemap';

// https://astro.build/config
export default defineConfig({
  site: 'https://legendarydnd.ca',
  redirects: {
    // Merged into other pages
    '/briefing': '/story',
    '/spectators': '/event#watching',
    '/war-board': '/dm-prep#war-board',
    '/support': '/crew#costs',
    // Part One theaters, now in the archive
    '/theaters/beach-assault': '/golden-sword/theaters/beach-assault',
    '/theaters/siege-train': '/golden-sword/theaters/siege-train',
    '/theaters/portals-bridges': '/golden-sword/theaters/portals-bridges',
    '/theaters/air-battle': '/golden-sword/theaters/air-battle',
  },
  integrations: [tailwind(), sitemap()],
});
