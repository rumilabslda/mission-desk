export function createKey(passphrase: string): { privatePem: string; publicKey: string };
export function signUpdateFiles(ymls: string[], keys: { pem: string; passphrase: string }[]): string;
