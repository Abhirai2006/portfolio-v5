/**
 * Scroll layout of the Sahara, shared by the page (no three.js here) and the stage (V60).
 * Global progress g: 0..1 is the opening (before dawn), then +1 per chapter, then the finale (night).
 * The whole walk is one day, so every g also has a time of day and a real sun position.
 */
export const CHAPTERS = 9;
export const FINALE_AT = 1 + CHAPTERS;
export const TOTAL = FINALE_AT + 1;
export const OPENING_VH = 3.6;
export const CHAPTER_VH = 2.4;
export const sectionVh = () => 100 + (OPENING_VH + (TOTAL - 1) * CHAPTER_VH) * 100;

export function progressAt(y: number, vh: number) {
  const open = OPENING_VH * vh;
  if (y <= open) return Math.max(0, y / open);
  return Math.min(TOTAL, 1 + (y - open) / (CHAPTER_VH * vh));
}

/**
 * Local solar time (hours) at each whole g: before dawn, dawn, early, morning, late morning, noon,
 * afternoon, late afternoon, sunset, dusk, night, deep night. Between them it runs on linearly.
 */
const HOURS = [5.35, 6.1, 6.9, 8.4, 10.3, 12.0, 14.6, 16.4, 17.75, 18.2, 18.85, 20.5];

export function hourAt(g: number) {
  const c = Math.min(HOURS.length - 1, Math.max(0, g));
  const i = Math.min(HOURS.length - 2, Math.floor(c));
  const t = c - i;
  return HOURS[i] + (HOURS[i + 1] - HOURS[i]) * t;
}

/** The central Sahara (the chooser's marker): latitude in degrees north. */
export const LATITUDE = 23.4;

/**
 * Where the sun is at a local solar hour, on an equinox day (declination 0) at LATITUDE.
 * Elevation and azimuth in radians; azimuth from north towards east.
 * sin(el) = cos(lat)·cos(H); at the equinox the sun rises due east and sets due west.
 */
export function sunAt(hour: number) {
  const lat = (LATITUDE * Math.PI) / 180;
  const H = ((hour - 12) * 15 * Math.PI) / 180;
  const el = Math.asin(Math.cos(lat) * Math.cos(H));
  const az = Math.atan2(-Math.sin(H), -Math.cos(H) * Math.sin(lat));
  return { elevation: el, azimuth: (az + 2 * Math.PI) % (2 * Math.PI) };
}

/** World axes: +x east, +y up, -z north (three.js convention): the direction towards the sun. */
export function sunDirection(hour: number): [number, number, number] {
  const { elevation: el, azimuth: az } = sunAt(hour);
  return [Math.cos(el) * Math.sin(az), Math.sin(el), -Math.cos(el) * Math.cos(az)];
}
