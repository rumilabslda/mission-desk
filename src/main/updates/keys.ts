/**
 * The public keys updates must be signed with (docs/RELEASING.md, "The update key"). Any one is enough, so
 * a new key can ship before the old one goes. `npm run update-key` adds one. With none, no update installs.
 */
export const UPDATE_KEYS: readonly string[] = [
];
