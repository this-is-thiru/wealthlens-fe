import { TestBed } from '@angular/core/testing';
import { BrokerImportStartStateService } from './broker-import-start-state.service';
import { StorageService } from './storage.service';

describe('BrokerImportStartStateService', () => {
  let service: BrokerImportStartStateService;
  let store: Map<string, string>;

  beforeEach(() => {
    store = new Map<string, string>();
    const storageMock = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
    };

    TestBed.configureTestingModule({
      providers: [{ provide: StorageService, useValue: storageMock }],
    });
    service = TestBed.inject(BrokerImportStartStateService);
  });

  it('tracks configured (broker, accountHolderId) per user and isolates across users', () => {
    expect(service.isConfigured('alice@example.com', 'ZERODHA', 'h-self')).toBe(
      false,
    );

    service.markConfigured(
      'Alice@Example.com',
      'ZERODHA',
      'h-self',
      '2025-04-01',
    );
    expect(service.isConfigured('alice@example.com', 'ZERODHA', 'h-self')).toBe(
      true,
    );
    expect(service.getSavedDate('alice@example.com', 'ZERODHA', 'h-self')).toBe(
      '2025-04-01',
    );
    expect(service.isConfigured('alice@example.com', 'FYERS', 'h-self')).toBe(
      false,
    );
    expect(service.isConfigured('alice@example.com', 'ZERODHA', 'h-2')).toBe(
      false,
    );

    // Different user must not see Alice's entries
    expect(service.isConfigured('bob@example.com', 'ZERODHA', 'h-self')).toBe(
      false,
    );
  });

  it('normalizes empty holder to SELF, clears stale entries, ignores demo user, and wipes on clearSession()', () => {
    service.markConfigured('demo@wealthlens.com', 'ZERODHA', '', '2025-04-01');
    expect(service.isConfigured('demo@wealthlens.com', 'ZERODHA', '')).toBe(
      false,
    );

    service.markConfigured('alice@example.com', 'UPSTOX', '');
    expect(service.isConfigured('alice@example.com', 'UPSTOX', null)).toBe(
      true,
    );
    expect(
      service.getSavedDate('alice@example.com', 'UPSTOX', null),
    ).toBeNull();

    service.clearEntry('alice@example.com', 'UPSTOX', '');
    expect(service.isConfigured('alice@example.com', 'UPSTOX', '')).toBe(false);

    service.markConfigured('alice@example.com', 'FYERS', 'h-1');
    service.clearSession();
    expect(service.isConfigured('alice@example.com', 'FYERS', 'h-1')).toBe(
      false,
    );
    expect(store.has(BrokerImportStartStateService.STORAGE_KEY)).toBe(false);
  });
});
