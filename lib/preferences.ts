import { isTheme } from './admin_html.ts';
import type { Theme } from './admin_html.ts';
import { isLocale } from './i18n.ts';
import type { Locale } from './i18n.ts';

// What the admin has chosen for the look of the admin pages: the theme, the
// language and whether the Live view is on. With STATE_FILE these are kept in
// the state database (the table admin_preferences, see lib/db.ts), so they are
// the same in every browser; there is one admin. None of them is a secret.
//
// A preference that was never chosen is not there, and the page falls back as
// it always has: ADMIN_THEME, the browser's language or ADMIN_LANGUAGE, and
// Live off. The language can be taken away again ("Automatic" in its menu). The language can be taken away again ("Automatic" in its menu).
export interface Preferences {
    theme?: Theme;
    language?: Locale;
    live?: boolean;
}

export type PreferenceName = keyof Preferences;
export const PREFERENCE_NAMES: readonly PreferenceName[] = ['theme', 'language', 'live'];

// How a preference is written in the database: always text.
export const preferenceText = (preferences: Preferences, name: PreferenceName): string | undefined => {
    if (name === 'live') return preferences.live === undefined ? undefined : preferences.live ? 'on' : 'off';
    return preferences[name];
};

// Takes one row of the database into `preferences`. A name or a value that
// this version does not know (a theme that was removed, or one that a newer
// version added) is passed over, as if nothing had been chosen.
export const readPreference = (preferences: Preferences, name: unknown, value: unknown): void => {
    if (typeof value !== 'string') return;
    if (name === 'theme' && isTheme(value)) preferences.theme = value;
    if (name === 'language' && isLocale(value)) preferences.language = value;
    if (name === 'live' && (value === 'on' || value === 'off')) preferences.live = value === 'on';
};
