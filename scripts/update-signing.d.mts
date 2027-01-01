export function createKey(passphrase: string): { privatePem: string; publicKey: string };
export function signUpdateFiles(ymls: string[], privatePem: string, passphrase: string): string;
