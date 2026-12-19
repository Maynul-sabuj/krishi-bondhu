// Small SQL helpers shared by the routes. The database is Postgres (Supabase in production, PGlite locally).
// Timestamps are stored as UTC text "YYYY-MM-DD HH:MM:SS", so comparisons and Date.parse(x + "Z") work as before.
const FMT = "'YYYY-MM-DD HH24:MI:SS'";
const UTC = "(now() at time zone 'utc')";

export const NOW = `to_char(${UTC}, ${FMT})`;
export const TODAY = `to_char(${UTC}, 'YYYY-MM-DD')`;
// Time shifted by an interval given as a bind parameter, e.g. shift() with the value "-5 days" or "-9 months".
export const shift = () => `to_char(${UTC} + (?)::interval, ${FMT})`;
export const shiftDay = () => `to_char(${UTC} + (?)::interval, 'YYYY-MM-DD')`;
// Same, with a fixed literal such as ago("1 day"). Only pass constants here, never user input.
export const ago = (interval) => `to_char(${UTC} - interval '${interval}', ${FMT})`;
export const agoDay = (interval) => `to_char(${UTC} - interval '${interval}', 'YYYY-MM-DD')`;
