import { JwtSignOptions } from '@nestjs/jwt';

export type AuthTokenPayload = {
  sub: number;
  jti: string;
  email: string;
  username: string;
  role: number;
  iat?: number;
  exp?: number;
};

export type AuthTokens = {
  accessToken: string;
  refreshToken: string;
  refreshTokenExpiresAt: Date;
};

const DURATION_PATTERN = /^(\d+)([smhd])$/;

const DURATION_UNITS: Record<string, number> = {
  s: 1000,
  m: 60_000,
  h: 3_600_000,
  d: 86_400_000,
};

/**
 * Convert JWT expiration input into an absolute Date used for refresh token persistence.
 */
export const resolveExpirationDate = (
  expiresIn: JwtSignOptions['expiresIn'],
): Date => {
  if (typeof expiresIn === 'number') {
    return new Date(Date.now() + expiresIn * 1000);
  }

  if (typeof expiresIn === 'string') {
    const normalizedValue = expiresIn.trim();
    const asNumber = Number(normalizedValue);

    if (!Number.isNaN(asNumber)) {
      return new Date(Date.now() + asNumber * 1000);
    }

    const durationMatch = normalizedValue.match(DURATION_PATTERN);

    if (durationMatch) {
      const [, amount, unit] = durationMatch;
      return new Date(Date.now() + Number(amount) * DURATION_UNITS[unit]);
    }
  }

  throw new Error(`Unsupported JWT expiresIn value: ${String(expiresIn)}`);
};
