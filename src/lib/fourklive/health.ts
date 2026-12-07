/* ──────────────────────────────────────────────────────────────────────────
   Reading a TV's health report (app 1.3.1+) for /admin.

   The TV sends it with its usual state poll (every 2 min in the app, 10 s on
   Activation, 30 s on the lock screen); the Worker stores it when it changes and
   refreshes lastSeenAt at least every 10 min. So a TV not seen for 15 min is off.
   ────────────────────────────────────────────────────────────────────────── */

import type { DeviceHealth } from './api';

export type HealthState = 'watching' | 'open' | 'background' | 'locked' | 'offline' | 'unknown';

/** Past this, the TV (or the app) is off: a running app refreshes lastSeenAt sooner. */
export const OFFLINE_AFTER_MS = 15 * 60 * 1000;

export function healthState(h: DeviceHealth | null | undefined, lastSeenAt: number, now: number): HealthState {
  if (!h) return 'unknown';
  if (now - lastSeenAt > OFFLINE_AFTER_MS) return 'offline';
  if (h.screen === 'playing') return 'watching';
  if (h.screen === 'background') return 'background';
  if (h.screen === 'locked' || h.screen === 'blocked') return 'locked';
  return 'open';
}

/** The playlist is known not to work (wrong login, expired line, server down…). */
export function playlistFailing(h: DeviceHealth | null | undefined): boolean {
  return !!h?.playlist && h.playlist !== 'ok' && h.playlist !== 'none';
}
