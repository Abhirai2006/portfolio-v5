// Canonical site URL: the live site unless VITE_SITE_URL is set at build time (e.g. a custom domain).
// It must never fall back to the dev server, or search engines and link previews get localhost.
export const LIVE_URL = "https://portfoli0.abhirai2006.workers.dev";
export const SITE = ((import.meta.env.VITE_SITE_URL as string | undefined) || LIVE_URL).replace(
  /\/$/,
  "",
);
export const SITE_HOST = SITE.replace(/^https?:\/\//, "");
