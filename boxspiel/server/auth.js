// Anmeldung mit Better Auth: Gäste, Code per E-Mail und Google. Gespeichert wird nur, was die Anmeldung braucht.
import { betterAuth } from 'better-auth';
import { anonymous, emailOTP } from 'better-auth/plugins';

const YEAR = 365 * 24 * 3600;

export function authOptions({ pool, secret, site, secure = false, google = null, mail = null, trustProxy = false, onLink, mayMail = async () => true }) {
  return {
    database: pool, secret, baseURL: site || undefined, basePath: '/api/auth',
    trustedOrigins: site ? [site] : [],
    telemetry: { enabled: false }, logger: { level: secure ? 'warn' : 'error' },
    session: { expiresIn: YEAR, updateAge: 24 * 3600 }, // ein Gast hat nur dieses Cookie
    account: { updateAccountOnSignIn: false, accountLinking: { enabled: true } },
    advanced: {
      useSecureCookies: secure,
      defaultCookieAttributes: { httpOnly: true, sameSite: 'lax', secure }, // lax, sonst käme man von Google ohne Sitzung zurück
      // Die Adresse zählt nur, wenn sie vom Hoster selbst stammt
      ipAddress: { ipAddressHeaders: trustProxy ? ['x-real-ip'] : ['x-game-ip'] },
    },
    rateLimit: { enabled: true, storage: 'database', window: 60, max: 60, customRules: {
      '/email-otp/send-verification-otp': { window: 60, max: 10 }, '/sign-in/email-otp': { window: 60, max: 20 }, '/get-session': false,
    } },
    // Weder Adresse, Gerät, Klarname, Bild noch Zugriffsschlüssel von Google werden gebraucht
    databaseHooks: {
      user: { create: { before: async user => ({ data: { ...user, name: 'Player', image: null } }) } },
      session: { create: { before: async s => ({ data: { ...s, ipAddress: null, userAgent: null } }) } },
      account: { create: { before: async a => ({ data: { ...a, accessToken: null, refreshToken: null, idToken: null } }) } },
    },
    socialProviders: google ? { google: { ...google, disableDefaultScope: true, scope: ['openid', 'email'], prompt: 'select_account' } } : {},
    plugins: [
      anonymous({ onLinkAccount: ({ anonymousUser, newUser }) => onLink(anonymousUser.user.id, newUser.user.id) }),
      ...(mail ? [emailOTP({ otpLength: 6, expiresIn: 600, allowedAttempts: 3, storeOTP: 'hashed',
        async sendVerificationOTP({ email, otp }) { if (await mayMail(email)) await mail(email, otp); } })] : []),
    ],
  };
}
export const createAuth = o => betterAuth(authOptions(o));
