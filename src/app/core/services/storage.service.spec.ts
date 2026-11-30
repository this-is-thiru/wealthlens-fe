import { describe, it, expect, beforeEach } from 'vitest';
import { StorageService } from './storage.service';
import { UserRole } from '@core/enums';

function toBase64Url(obj: unknown): string {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  let binary = '';
  for (const b of bytes) {
    binary += String.fromCharCode(b);
  }
  return btoa(binary)
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
}

function makeBase64UrlJwt(payload: Record<string, unknown>): string {
  const header = toBase64Url({ alg: 'HS256', typ: 'JWT' });
  const body = toBase64Url(payload);
  return `${header}.${body}.sig`;
}

describe('StorageService', () => {
  let service: StorageService;

  beforeEach(() => {
    service = new StorageService();
  });

  it('decodes Base64URL JWT payloads containing - and _ characters without padding', () => {
    // Payload intentionally crafted with characters producing '-' and '_' in Base64URL
    const futureExp = Math.floor(Date.now() / 1000) + 900;
    const token = makeBase64UrlJwt({
      sub: 'user+test_1@wealthlens.in',
      note: '??>>~~',
      exp: futureExp,
      authorities: ['ROLE_USER'],
    });

    const payloadPart = token.split('.')[1];
    expect(payloadPart).toMatch(/[-_]/);
    expect(payloadPart).not.toContain('=');

    expect(service.isTokenValid(token)).toBe(true);
    expect(service.getTokenExpiry(token)).toBe(futureExp * 1000);
    expect(service.getUserEmailFromToken(token)).toBe(
      'user+test_1@wealthlens.in',
    );
    expect(service.getUserAuthoritiesFromToken(token)).toEqual([UserRole.USER]);
  });

  it('filters out Spring Security FACTOR_PASSWORD authority regardless of order', () => {
    const token = makeBase64UrlJwt({
      sub: 'investor@wealthlens.in',
      exp: Math.floor(Date.now() / 1000) + 900,
      authorities: ['FACTOR_PASSWORD', 'ROLE_USER'],
    });

    expect(service.getUserAuthoritiesFromToken(token)).toEqual([UserRole.USER]);
    expect(service.getUserRoleFromToken(token)).toBe(UserRole.USER);
  });

  it('prioritizes SUPER_USER over USER in getUserRoleFromToken', () => {
    const token = makeBase64UrlJwt({
      sub: 'owner@wealthlens.in',
      exp: Math.floor(Date.now() / 1000) + 900,
      authorities: ['FACTOR_PASSWORD', 'ROLE_USER', 'ROLE_SUPER_USER'],
    });

    expect(service.getUserAuthoritiesFromToken(token)).toEqual([
      UserRole.USER,
      UserRole.SUPER_USER,
    ]);
    expect(service.getUserRoleFromToken(token)).toBe(UserRole.SUPER_USER);
  });

  it('returns false / null / [] for expired or malformed tokens', () => {
    const expired = makeBase64UrlJwt({
      sub: 'expired@wealthlens.in',
      exp: Math.floor(Date.now() / 1000) - 60,
      authorities: ['ROLE_USER'],
    });

    expect(service.isTokenValid(expired)).toBe(false);
    expect(service.isTokenValid('not-a-jwt')).toBe(false);
    expect(service.getTokenExpiry('not-a-jwt')).toBeNull();
    expect(service.getUserEmailFromToken('not-a-jwt')).toBeNull();
    expect(service.getUserAuthoritiesFromToken('not-a-jwt')).toEqual([]);
  });
});
