/**
 * Browser-only environment flags. Never import this from simulation code
 * (Player/TileMap/GameSim) because the Netlify leaderboard function re-runs that code on the server.
 */

const params = new URLSearchParams(window.location.search);

function sessionFlag(key: string, enabled: boolean): boolean {
  try {
    if (enabled) window.sessionStorage.setItem(key, '1');
    return enabled || window.sessionStorage.getItem(key) === '1';
  } catch {
    return enabled;
  }
}

/** Opening the game with ?edit jumps straight into the level maker (implies dev tools) */
export const EDIT_MODE_REQUESTED = params.has('edit');

/**
 * Developer tools (DEV button, F2 panel, typed cheats, teleport, console API) are hidden
 * on the live site unless the URL contains ?dev (or ?edit). The flag sticks for the browser tab.
 */
export const DEV_TOOLS_ENABLED: boolean =
  import.meta.env.DEV ||
  sessionFlag('crown_climb_dev_session', params.has('dev') || EDIT_MODE_REQUESTED);

/** Base URL for the Netlify Functions API (same origin by default) */
export const API_BASE: string = (import.meta.env.VITE_API_BASE as string | undefined) ?? '';

export const APP_VERSION = '2.0.0';
