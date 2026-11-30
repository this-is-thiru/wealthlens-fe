import { Injectable } from '@angular/core';
import { StorageKey, UserRole } from '@core/enums';

const KNOWN_ROLES = new Set<string>(Object.values(UserRole));

@Injectable({
  providedIn: 'root',
})
export class StorageService {
  isBrowser(): boolean {
    return typeof window !== 'undefined';
  }

  getItem(key: string): string | null {
    return this.isBrowser() ? localStorage.getItem(key) : null;
  }

  setItem(key: string, value: string): void {
    if (this.isBrowser()) {
      localStorage.setItem(key, value);
    }
  }

  removeItem(key: string): void {
    if (this.isBrowser()) {
      localStorage.removeItem(key);
    }
  }

  clear(): void {
    if (this.isBrowser()) {
      localStorage.clear();
    }
  }

  getSessionItem(key: string): string | null {
    return this.isBrowser() ? sessionStorage.getItem(key) : null;
  }

  setSessionItem(key: string, value: string): void {
    if (this.isBrowser()) {
      sessionStorage.setItem(key, value);
    }
  }

  removeSessionItem(key: string): void {
    if (this.isBrowser()) {
      sessionStorage.removeItem(key);
    }
  }

  private decodeJwtPayload(token: string): Record<string, unknown> | null {
    if (!token) return null;

    try {
      const parts = token.split('.');
      if (parts.length < 2 || !parts[1]) return null;

      // RFC 7515 JWT payloads are Base64URL-encoded without padding
      const base64 = parts[1].replaceAll('-', '+').replaceAll('_', '/');
      const padLength = (4 - (base64.length % 4)) % 4;
      const padded = base64 + '='.repeat(padLength);
      const binary = atob(padded);
      const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
      const json = new TextDecoder().decode(bytes);
      const parsed: unknown = JSON.parse(json);

      return parsed && typeof parsed === 'object'
        ? (parsed as Record<string, unknown>)
        : null;
    } catch {
      return null;
    }
  }

  isTokenValid(token: string): boolean {
    const decoded = this.decodeJwtPayload(token);
    if (!decoded || typeof decoded['exp'] !== 'number') return false;

    const currentTime = Math.floor(Date.now() / 1000);
    return decoded['exp'] > currentTime;
  }

  isUserAuthenticated(): boolean {
    const token = this.getItem(StorageKey.JWT_TOKEN);
    return !!token && this.isTokenValid(token);
  }

  getTokenExpiry(token: string): number | null {
    const decoded = this.decodeJwtPayload(token);
    return decoded && typeof decoded['exp'] === 'number'
      ? decoded['exp'] * 1000
      : null;
  }

  getUserEmailFromToken(token: string): string | null {
    const decoded = this.decodeJwtPayload(token);
    if (!decoded) return null;

    const email = decoded['email'] ?? decoded['sub'];
    return typeof email === 'string' && email.trim() ? email : null;
  }

  /**
   * Extracts normalized role names (`SUPER_USER`, `USER`) from a JWT's `authorities` claim,
   * excluding non-role Spring Security factor authorities such as `FACTOR_PASSWORD`.
   */
  getUserAuthoritiesFromToken(token: string): string[] {
    const decoded = this.decodeJwtPayload(token);
    if (!decoded) return [];

    const rawAuthorities =
      decoded['authorities'] ?? decoded['roles'] ?? decoded['role'];
    if (!rawAuthorities) return [];

    let list: string[] = [];
    if (Array.isArray(rawAuthorities)) {
      list = rawAuthorities.map((item: unknown) => {
        if (typeof item === 'string') return item;
        if (
          item &&
          typeof item === 'object' &&
          typeof (item as Record<string, unknown>)['authority'] === 'string'
        ) {
          return (item as Record<string, unknown>)['authority'] as string;
        }
        return '';
      });
    } else if (typeof rawAuthorities === 'string') {
      list = rawAuthorities.split(',').map((s) => s.trim());
    }

    const roles = list
      .map((entry) => entry.trim().toUpperCase())
      .filter((entry) => {
        if (!entry || entry.startsWith('FACTOR_')) return false;
        return entry.startsWith('ROLE_') || KNOWN_ROLES.has(entry);
      })
      .map((entry) => entry.replace(/^ROLE_/, ''));

    return Array.from(new Set(roles));
  }

  getUserRoleFromToken(token: string): UserRole | string | null {
    const authorities = this.getUserAuthoritiesFromToken(token);
    if (authorities.includes(UserRole.SUPER_USER)) return UserRole.SUPER_USER;
    if (authorities.includes(UserRole.USER)) return UserRole.USER;
    return authorities.length > 0 ? authorities[0] : null;
  }
}
