import { createSessionTools, sessionCookieMaxAge, sessionCookieName } from 'tropical-nomads-account';
import { builtSessionSecret } from './session-secret.ts';

const tools = createSessionTools(() => builtSessionSecret);

export { sessionCookieMaxAge, sessionCookieName };

export const configuredSessionSecret = tools.configuredSessionSecret;

export const sessionSecretConfigured = tools.sessionSecretConfigured;

export const createSessionToken = tools.createSessionToken;

export const sealPayload = tools.sealPayload;

export const openPayload = tools.openPayload;

export const readSessionSub = tools.readSessionSub;
