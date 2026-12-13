import { Injectable, inject } from '@angular/core';
import { BrokerName } from '@models/asset-request.model';
import { StorageService } from './storage.service';

interface StoredBrokerImportStartsEnvelope {
  owner: string;
  entries: Record<string, string>;
}

const DEMO_EMAIL = 'demo@wealthlens.com';
const CONFIGURED_SENTINEL = 'configured';

/**
 * Pure-UI, user-scoped `localStorage` cache tracking which `(brokerName, accountHolderId)`
 * pairs already have an Import Start Date configured on the backend.
 *
 * Backend `BrokerImportController` only exposes `PUT /broker-import-starts` and
 * `POST /transactions/broker-imports` (no `GET` endpoint), so this service learns
 * configured pairs from successful saves, confirmed 400 "already set" responses, and
 * successful broker imports, and clears on sign-out via `AuthService.clearLocalSession()`.
 */
@Injectable({
  providedIn: 'root',
})
export class BrokerImportStartStateService {
  static readonly STORAGE_KEY = 'wealthlens_broker_import_starts';

  private readonly storageService = inject(StorageService);

  isConfigured(
    email: string | null | undefined,
    brokerName: BrokerName | null | undefined,
    accountHolderId: string | null | undefined,
  ): boolean {
    const owner = this.normalizeOwner(email);
    if (!owner || !brokerName) return false;
    const envelope = this.readEnvelope(owner);
    if (!envelope) return false;
    return Boolean(
      envelope.entries[this.entryKey(brokerName, accountHolderId)],
    );
  }

  getSavedDate(
    email: string | null | undefined,
    brokerName: BrokerName | null | undefined,
    accountHolderId: string | null | undefined,
  ): string | null {
    const owner = this.normalizeOwner(email);
    if (!owner || !brokerName) return null;
    const envelope = this.readEnvelope(owner);
    const val = envelope?.entries[this.entryKey(brokerName, accountHolderId)];
    if (!val || val === CONFIGURED_SENTINEL) return null;
    return val;
  }

  markConfigured(
    email: string | null | undefined,
    brokerName: BrokerName | null | undefined,
    accountHolderId: string | null | undefined,
    startsOn?: string | null,
  ): void {
    const owner = this.normalizeOwner(email);
    if (!owner || owner === DEMO_EMAIL || !brokerName) return;

    const current = this.readEnvelope(owner) ?? { owner, entries: {} };
    const key = this.entryKey(brokerName, accountHolderId);
    const trimmedDate = startsOn?.trim();
    current.entries[key] =
      trimmedDate || current.entries[key] || CONFIGURED_SENTINEL;
    this.writeEnvelope(current);
  }

  clearEntry(
    email: string | null | undefined,
    brokerName: BrokerName | null | undefined,
    accountHolderId: string | null | undefined,
  ): void {
    const owner = this.normalizeOwner(email);
    if (!owner || !brokerName) return;
    const current = this.readEnvelope(owner);
    if (!current) return;
    const key = this.entryKey(brokerName, accountHolderId);
    if (!(key in current.entries)) return;
    delete current.entries[key];
    this.writeEnvelope(current);
  }

  clearSession(): void {
    this.storageService.removeItem(BrokerImportStartStateService.STORAGE_KEY);
  }

  private normalizeOwner(email: string | null | undefined): string | null {
    if (!email) return null;
    const normalized = email.trim().toLowerCase();
    return normalized.length > 0 ? normalized : null;
  }

  private entryKey(
    brokerName: BrokerName,
    accountHolderId: string | null | undefined,
  ): string {
    const holder = accountHolderId?.trim() || 'SELF';
    return `${brokerName}::${holder}`;
  }

  private readEnvelope(owner: string): StoredBrokerImportStartsEnvelope | null {
    const raw = this.storageService.getItem(
      BrokerImportStartStateService.STORAGE_KEY,
    );
    if (!raw) return null;
    try {
      const parsed: unknown = JSON.parse(raw);
      if (
        !parsed ||
        typeof parsed !== 'object' ||
        Array.isArray(parsed) ||
        typeof (parsed as { owner?: unknown }).owner !== 'string' ||
        !(parsed as { entries?: unknown }).entries ||
        typeof (parsed as { entries?: unknown }).entries !== 'object' ||
        Array.isArray((parsed as { entries?: unknown }).entries)
      ) {
        return null;
      }
      const env = parsed as StoredBrokerImportStartsEnvelope;
      if (this.normalizeOwner(env.owner) !== owner) {
        return null;
      }
      const sanitized: Record<string, string> = {};
      for (const [k, v] of Object.entries(env.entries)) {
        if (typeof v === 'string' && v.trim()) {
          sanitized[k] = v.trim();
        }
      }
      return { owner, entries: sanitized };
    } catch {
      return null;
    }
  }

  private writeEnvelope(envelope: StoredBrokerImportStartsEnvelope): void {
    try {
      this.storageService.setItem(
        BrokerImportStartStateService.STORAGE_KEY,
        JSON.stringify(envelope),
      );
    } catch {
      // Ignore storage quota or unavailable storage errors
    }
  }
}
