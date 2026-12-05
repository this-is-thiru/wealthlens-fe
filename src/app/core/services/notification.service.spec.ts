import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  NotificationService,
  isSafeInternalLink,
} from './notification.service';

describe('NotificationService', () => {
  let service: NotificationService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [NotificationService, provideRouter([])],
    });
    service = TestBed.inject(NotificationService);
  });

  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('persists notifications in an owner-scoped envelope and restores them on reload for the same user', () => {
    service.syncForUser('Investor@WealthLens.com');
    service.addNotification(
      'Import complete',
      '12 trades imported',
      'success',
      '/investments-tracking',
    );

    const raw = localStorage.getItem(NotificationService.STORAGE_KEY);
    expect(raw).toBeTruthy();
    const parsed = JSON.parse(raw!) as { owner: string; items: unknown[] };
    expect(parsed.owner).toBe('investor@wealthlens.com');
    expect(parsed.items).toHaveLength(1);

    // Simulate page reload with a fresh service instance
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [NotificationService, provideRouter([])],
    });
    const reloaded = TestBed.inject(NotificationService);
    reloaded.syncForUser('investor@wealthlens.com');

    let restoredCount = 0;
    reloaded.notifications$.subscribe((list) => {
      restoredCount = list.length;
      if (list.length > 0) {
        expect(list[0].title).toBe('Import complete');
        expect(list[0].link).toBe('/investments-tracking');
        expect(list[0].timestamp).toBeInstanceOf(Date);
      }
    });
    expect(restoredCount).toBe(1);
  });

  it('discards legacy unowned arrays in localStorage instead of adopting them', () => {
    localStorage.setItem(
      NotificationService.STORAGE_KEY,
      JSON.stringify([
        {
          id: 'legacy-1',
          title: 'Legacy',
          message: 'Old user data',
          type: 'info',
          timestamp: new Date().toISOString(),
          read: false,
        },
      ]),
    );

    service.syncForUser('newuser@wealthlens.com');

    let items: unknown[] = ['sentinel'];
    service.notifications$.subscribe((list) => (items = list));
    expect(items).toEqual([]);
    expect(localStorage.getItem(NotificationService.STORAGE_KEY)).toBeNull();
  });

  it('wipes previous user notifications and toasts on account switch', () => {
    service.syncForUser('user-a@wealthlens.com');
    service.addNotification('User A alert', 'Private A', 'info', '/portfolio');

    service.syncForUser('user-b@wealthlens.com');

    let notifications: unknown[] = ['sentinel'];
    let toasts: unknown[] = ['sentinel'];
    service.notifications$.subscribe((list) => (notifications = list));
    service.toasts$.subscribe((list) => (toasts = list));

    expect(notifications).toEqual([]);
    expect(toasts).toEqual([]);
    expect(localStorage.getItem(NotificationService.STORAGE_KEY)).toBeNull();
  });

  it('clears memory, toasts, and localStorage on clearSessionNotifications()', () => {
    service.syncForUser('user-a@wealthlens.com');
    service.addNotification('Saved', 'Done', 'success', '/portfolio');

    service.clearSessionNotifications();

    let notifications: unknown[] = ['sentinel'];
    let toasts: unknown[] = ['sentinel'];
    service.notifications$.subscribe((list) => (notifications = list));
    service.toasts$.subscribe((list) => (toasts = list));

    expect(notifications).toEqual([]);
    expect(toasts).toEqual([]);
    expect(localStorage.getItem(NotificationService.STORAGE_KEY)).toBeNull();
  });

  it('does not persist notifications to localStorage while signed out', () => {
    service.addNotification(
      'Session Expired',
      'Please sign in again.',
      'warning',
      null,
    );

    expect(localStorage.getItem(NotificationService.STORAGE_KEY)).toBeNull();

    let toastCount = 0;
    service.toasts$.subscribe((list) => (toastCount = list.length));
    expect(toastCount).toBe(1);
  });

  it('caps notification history at 100 items (newest first)', () => {
    service.syncForUser('cap@wealthlens.com');
    for (let i = 1; i <= 115; i += 1) {
      service.addNotification(`Title ${i}`, `Message ${i}`, 'info', null);
    }

    let items: { title: string }[] = [];
    service.notifications$.subscribe((list) => (items = list));

    expect(items).toHaveLength(100);
    expect(items[0].title).toBe('Title 115');
    expect(items[99].title).toBe('Title 16');
  });

  it('silently discards corrupt JSON and invalid entries without console.error', () => {
    const consoleSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    localStorage.setItem(NotificationService.STORAGE_KEY, '{not-valid-json');

    service.syncForUser('corrupt@wealthlens.com');

    let items: unknown[] = ['sentinel'];
    service.notifications$.subscribe((list) => (items = list));
    expect(items).toEqual([]);
    expect(localStorage.getItem(NotificationService.STORAGE_KEY)).toBeNull();
    expect(consoleSpy).not.toHaveBeenCalled();
  });

  it('strips unsafe external or protocol-relative links while keeping safe internal links', () => {
    expect(isSafeInternalLink('/investments-tracking')).toBe(true);
    expect(isSafeInternalLink('https://evil.example')).toBe(false);
    expect(isSafeInternalLink('//evil.example/path')).toBe(false);
    expect(isSafeInternalLink('javascript:alert(1)')).toBe(false);

    service.syncForUser('links@wealthlens.com');
    service.addNotification(
      'Unsafe',
      'Blocked',
      'warning',
      'https://evil.example',
    );
    service.addNotification(
      'Safe',
      'Allowed',
      'success',
      '/portfolio-analytics',
    );

    let links: (string | undefined)[] = [];
    service.notifications$.subscribe((list) => {
      links = list.map((n) => n.link);
    });
    expect(links).toEqual(['/portfolio-analytics', undefined]);
  });
});
