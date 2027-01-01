// Signs updates with a key that never goes to GitHub (docs/RELEASING.md, "The update key").
//   npm run update-key                    makes the key and adds its public half to src/main/updates/keys.ts
//   npm run sign-update -- <folder>       signs the latest*.yml files in a folder
//   node scripts/update-signing.mjs check fails when the app has no key (the Release workflow runs it)
import { createPrivateKey, createPublicKey, generateKeyPairSync, sign } from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { UPDATE_KEYS } from '../src/main/updates/keys.ts';
import { SIGNATURES_FILE, signedMessage, verifyUpdate } from '../src/main/updates/signature.ts';

const yaml = createRequire(import.meta.url)('js-yaml');
const KEYS_FILE = fileURLToPath(new URL('../src/main/updates/keys.ts', import.meta.url));
// MISSIONDESK_UPDATE_KEY: another place, or several to sign with (separated like PATH) while the key changes.
const home = (p) => p.replace(/^~(?=\/)/, os.homedir());
const KEY_FILES = (process.env.MISSIONDESK_UPDATE_KEY || '~/.mission-desk/update-key.pem').split(path.delimiter).filter(Boolean).map(home);
const MIN = 12;

const publicOf = (key) => createPublicKey(key).export({ type: 'spki', format: 'der' }).toString('base64');

export function createKey(passphrase) {
  if (passphrase.length < MIN) throw new Error(`The passphrase needs at least ${MIN} characters.`);
  const { privateKey } = generateKeyPairSync('ed25519');
  return { privatePem: privateKey.export({ type: 'pkcs8', format: 'pem', cipher: 'aes-256-cbc', passphrase }), publicKey: publicOf(privateKey) };
}

/** One signature per latest*.yml and key, a line each. */
export function signUpdateFiles(ymls, keys) {
  const infos = ymls.map((y) => yaml.load(y));
  if (new Set(infos.map((i) => i?.version)).size !== 1) throw new Error('The files are not all of the same version.');
  const messages = infos.map(signedMessage);
  if (messages.includes(null)) throw new Error('A file lists nothing that can be signed.');
  const lines = keys.flatMap(({ pem, passphrase }) => {
    const key = createPrivateKey({ key: pem, passphrase });
    return messages.map((m) => sign(null, Buffer.from(m), key).toString('base64'));
  });
  return `${lines.join('\n')}\n`;
}

/** Reads a line from the terminal without showing it. */
function askHidden(question) {
  const { stdin, stdout } = process;
  if (!stdin.isTTY) throw new Error('Run this in a terminal: it asks for the passphrase.');
  return new Promise((resolve, reject) => {
    let typed = '';
    stdin.setRawMode(true).resume().setEncoding('utf8'); // before the question, so nothing typed is ever shown
    stdout.write(question);
    const done = (fn) => {
      stdin.setRawMode(false).pause().off('data', onData);
      stdout.write('\n');
      fn();
    };
    const onData = (chunk) => {
      for (const c of chunk) {
        if (c === '\r' || c === '\n') return done(() => resolve(typed));
        if (c === '\u0003') return done(() => reject(new Error('Cancelled.')));
        typed = c === '\u007f' ? typed.slice(0, -1) : typed + c;
      }
    };
    stdin.on('data', onData);
  });
}

async function newKey() {
  const [KEY_FILE, ...others] = KEY_FILES;
  if (others.length) throw new Error('Name one file for the new key.');
  if (fs.existsSync(KEY_FILE)) throw new Error(`There is already a key at ${KEY_FILE}. Move it away first if you really want another.`);
  const passphrase = await askHidden(`Choose a passphrase (${MIN} characters or more; it isn't shown): `);
  const key = createKey(passphrase);
  if ((await askHidden('Again: ')) !== passphrase) throw new Error('The two are different. Nothing was saved.');
  fs.mkdirSync(path.dirname(KEY_FILE), { recursive: true, mode: 0o700 });
  fs.writeFileSync(KEY_FILE, key.privatePem, { mode: 0o600, flag: 'wx' });
  const source = fs.readFileSync(KEYS_FILE, 'utf8');
  fs.writeFileSync(KEYS_FILE, source.replace(/\n\];\s*$/, `\n  '${key.publicKey}',\n];\n`));
  console.log(`Saved ${KEY_FILE} and added its public half to src/main/updates/keys.ts.`);
  console.log('Keep a copy of the key file and the passphrase somewhere safe: without them, installed copies can never be updated again.');
}

async function signFolder(folder) {
  const names = fs.readdirSync(folder).filter((n) => /^latest(-\w+)?\.yml$/.test(n)).sort();
  for (const n of ['latest-linux.yml', 'latest-mac.yml', 'latest.yml']) if (!names.includes(n)) throw new Error(`${n} is missing from ${folder}.`);
  const ymls = names.map((n) => fs.readFileSync(path.join(folder, n), 'utf8'));
  const { version } = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  for (const y of ymls) {
    const info = yaml.load(y);
    if (info.version !== version) throw new Error(`These files are for ${info.version}, but this is ${version}.`);
    for (const f of info.files) console.log(`${info.version}  ${f.url}`);
  }
  const keys = [];
  for (const file of KEY_FILES) keys.push({ pem: fs.readFileSync(file, 'utf8'), passphrase: await askHidden(`Passphrase of ${path.basename(file)}: `) });
  const text = signUpdateFiles(ymls, keys);
  if (!ymls.every((y) => verifyUpdate(yaml.load(y), text, UPDATE_KEYS))) throw new Error('The app would refuse this signature: its public key is not in src/main/updates/keys.ts.');
  const out = path.join(folder, SIGNATURES_FILE);
  fs.writeFileSync(out, text);
  console.log(`Signed. Add ${out} to the draft release, then publish it.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [command, folder] = process.argv.slice(2);
  try {
    if (command === 'new-key') await newKey();
    else if (command === 'sign' && folder) await signFolder(folder);
    else if (command === 'check') {
      if (!UPDATE_KEYS.length) throw new Error('src/main/updates/keys.ts has no key: installed copies could never update again. See docs/RELEASING.md, "The update key".');
    } else throw new Error('Use: new-key | sign <folder> | check');
  } catch (e) {
    console.error(e.code === 'ERR_OSSL_BAD_DECRYPT' ? 'Wrong passphrase.' : e.message);
    process.exit(1);
  }
}
