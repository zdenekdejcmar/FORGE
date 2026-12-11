import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

export const opaque = () => randomBytes(32).toString('base64url');
export const digest = (value: string) => createHash('sha256').update(value).digest('base64url');
export const opaquePattern = /^[A-Za-z0-9_-]{43}$/;

export function encryptionKey(value?: string) {
  if (!value || !opaquePattern.test(value)) return undefined;
  const key = Buffer.from(value, 'base64url');
  return key.length === 32 ? key : undefined;
}

export function seal(key: Buffer, context: string, value: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(context));
  const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), encrypted].map((part) => part.toString('base64url')).join('.');
}

export function openSealed(key: Buffer, context: string, value: string) {
  const [iv, tag, encrypted] = value.split('.').map((part) => Buffer.from(part, 'base64url'));
  const cipher = createDecipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(context));
  cipher.setAuthTag(tag);
  return Buffer.concat([cipher.update(encrypted), cipher.final()]).toString('utf8');
}
