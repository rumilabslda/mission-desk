import { createPublicKey, verify } from 'node:crypto';

// Also imported by scripts/update-signing.mjs, which Node runs as it is: types only, no enums, no app imports.

/** The part of electron-updater's update info (latest*.yml) that decides what is installed. */
export interface UpdateFiles {
  version: string;
  files?: { url: string; sha512?: string }[];
  packages?: unknown;
}

/** The release asset with one signature per latest*.yml, a line each. */
export const SIGNATURES_FILE = 'update-signatures.txt';

/** What is signed: the version and every file with its checksum (electron-updater checks the download against it). Null: nothing that may be installed. */
export function signedMessage(info: UpdateFiles): string | null {
  // "packages" are downloaded as well, by their own address: Mission Desk never has them.
  if (info.packages || !/^\d+\.\d+\.\d+(-[\w.]+)?$/.test(String(info.version)) || !Array.isArray(info.files) || !info.files.length) return null;
  const lines: string[] = [];
  for (const f of info.files) {
    if (typeof f?.url !== 'string' || !f.url || /\s/.test(f.url) || typeof f.sha512 !== 'string' || !/^[A-Za-z0-9+/]{86}==$/.test(f.sha512)) return null;
    lines.push(`${f.sha512} ${f.url}`);
  }
  return ['mission-desk-update', info.version, ...lines.sort()].join('\n');
}

/** Whether one of `keys` (Ed25519, base64 SPKI) signed exactly this update. */
export function verifyUpdate(info: UpdateFiles, signatures: string, keys: readonly string[]): boolean {
  const message = signedMessage(info);
  if (!message) return false;
  const candidates = signatures.split('\n').map((s) => s.trim()).filter((s) => /^[A-Za-z0-9+/]{86}==$/.test(s)).slice(0, 20);
  return keys.filter(Boolean).some((key) => {
    const publicKey = createPublicKey({ key: Buffer.from(key, 'base64'), format: 'der', type: 'spki' });
    return candidates.some((s) => verify(null, Buffer.from(message), publicKey, Buffer.from(s, 'base64')));
  });
}
