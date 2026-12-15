import { Injectable, inject } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { map } from 'rxjs/operators';
import { Router } from '@angular/router';
import { StorageService } from './storage.service';
import { sanitizeApiEndpoints } from '../utils/api-text-sanitizer.util';

export interface Notification {
  id: string;
  title: string;
  message: string;
  type: 'success' | 'error' | 'info' | 'warning';
  timestamp: Date;
  read: boolean;
  /** Page the notification is about; clicking it navigates there */
  link?: string;
}

interface StoredNotificationEnvelope {
  owner: string;
  items: unknown[];
}

const VALID_NOTIFICATION_TYPES: ReadonlySet<Notification['type']> = new Set([
  'success',
  'error',
  'info',
  'warning',
]);

export function isSafeInternalLink(link: unknown): link is string {
  if (typeof link !== 'string') {
    return false;
  }
  const trimmed = link.trim();
  return (
    trimmed.startsWith('/') &&
    !trimmed.startsWith('//') &&
    !trimmed.includes('\\') &&
    !/[\r\n]/.test(trimmed)
  );
}

@Injectable({
  providedIn: 'root',
})
export class NotificationService {
  static readonly STORAGE_KEY = 'notifications_list';
  static readonly MAX_NOTIFICATIONS = 100;

  private readonly storageService = inject(StorageService);
  private readonly router = inject(Router);

  private readonly _notifications = new BehaviorSubject<Notification[]>([]);
  public readonly notifications$ = this._notifications.asObservable();

  // For visual toasts
  private readonly _toasts = new BehaviorSubject<Notification[]>([]);
  public readonly toasts$ = this._toasts.asObservable();

  public readonly unreadCount$ = this.notifications$.pipe(
    map((notifications) => notifications.filter((n) => !n.read).length),
  );

  private activeOwner: string | null = null;
  private idCounter = 0;

  /**
   * Binds notification storage to the authenticated user (`email`).
   * - Same user already active: preserves current in-memory state.
   * - Cold load / refresh for same owner in storage: restores up to 100 valid items.
   * - Missing, corrupt, legacy unowned array, or different owner: wipes storage and starts empty.
   */
  syncForUser(email: string | null | undefined): void {
    const normalizedOwner = this.normalizeOwner(email);
    if (!normalizedOwner) {
      this.clearSessionNotifications();
      return;
    }

    if (this.activeOwner === normalizedOwner) {
      return;
    }

    if (this.activeOwner !== null) {
      this._toasts.next([]);
    }

    this.activeOwner = normalizedOwner;
    this.loadFromStorageForOwner(normalizedOwner);
  }

  /**
   * Clears in-memory notifications, active toasts, and persisted localStorage
   * when a user signs out, expires, changes password, or loses their session.
   */
  clearSessionNotifications(): void {
    this.activeOwner = null;
    this._notifications.next([]);
    this._toasts.next([]);
    this.storageService.removeItem(NotificationService.STORAGE_KEY);
  }

  /**
   * @param link page to open when the notification is clicked. Defaults to the
   * page it was raised on; pass `null` for notifications that aren't about a page.
   */
  addNotification(
    title: string,
    message: string,
    type: Notification['type'],
    link?: string | null,
  ): void {
    const rawLink =
      link === undefined ? this.currentPage() : (link ?? undefined);
    const safeLink = isSafeInternalLink(rawLink) ? rawLink.trim() : undefined;

    const newNotification: Notification = {
      id: this.generateId(),
      title: sanitizeApiEndpoints(title),
      message: sanitizeApiEndpoints(message),
      type,
      timestamp: new Date(),
      read: false,
      link: safeLink,
    };

    // Add to history (newest first, capped at MAX_NOTIFICATIONS)
    const updatedNotifications = [
      newNotification,
      ...this._notifications.getValue(),
    ].slice(0, NotificationService.MAX_NOTIFICATIONS);
    this._notifications.next(updatedNotifications);
    this.saveToStorage(updatedNotifications);

    // Add to active toasts
    const currentToasts = this._toasts.getValue();
    this._toasts.next([...currentToasts, newNotification]);
  }

  removeToast(id: string): void {
    const updatedToasts = this._toasts.getValue().filter((t) => t.id !== id);
    this._toasts.next(updatedToasts);
  }

  markAsRead(id: string): void {
    const updatedNotifications = this._notifications
      .getValue()
      .map((notif) => (notif.id === id ? { ...notif, read: true } : notif));
    this._notifications.next(updatedNotifications);
    this.saveToStorage(updatedNotifications);
  }

  markAllAsRead(): void {
    const updatedNotifications = this._notifications
      .getValue()
      .map((notif) => ({ ...notif, read: true }));
    this._notifications.next(updatedNotifications);
    this.saveToStorage(updatedNotifications);
  }

  clearNotification(id: string): void {
    const updatedNotifications = this._notifications
      .getValue()
      .filter((notif) => notif.id !== id);
    this._notifications.next(updatedNotifications);
    this.saveToStorage(updatedNotifications);
  }

  clearAllNotifications(): void {
    this._notifications.next([]);
    this.storageService.removeItem(NotificationService.STORAGE_KEY);
  }

  private loadFromStorageForOwner(owner: string): void {
    const saved = this.storageService.getItem(NotificationService.STORAGE_KEY);
    if (!saved) {
      this._notifications.next([]);
      return;
    }

    const parsed = this.parseEnvelope(saved);
    if (!parsed || this.normalizeOwner(parsed.owner) !== owner) {
      // Discard corrupt JSON, legacy unowned arrays, or another user's notifications
      this.storageService.removeItem(NotificationService.STORAGE_KEY);
      this._notifications.next([]);
      return;
    }

    const sanitized: Notification[] = [];
    for (const raw of parsed.items) {
      const item = this.sanitizeNotification(raw);
      if (item) {
        sanitized.push(item);
        if (sanitized.length >= NotificationService.MAX_NOTIFICATIONS) {
          break;
        }
      }
    }

    this._notifications.next(sanitized);

    if (sanitized.length !== parsed.items.length) {
      this.saveToStorage(sanitized);
    }
  }

  private parseEnvelope(raw: string): StoredNotificationEnvelope | null {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (
        !parsed ||
        typeof parsed !== 'object' ||
        Array.isArray(parsed) ||
        typeof (parsed as { owner?: unknown }).owner !== 'string' ||
        !Array.isArray((parsed as { items?: unknown }).items)
      ) {
        return null;
      }
      return parsed as StoredNotificationEnvelope;
    } catch {
      return null;
    }
  }

  private sanitizeNotification(raw: unknown): Notification | null {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return null;
    }

    const candidate = raw as Record<string, unknown>;
    if (
      typeof candidate['id'] !== 'string' ||
      candidate['id'].trim().length === 0 ||
      typeof candidate['title'] !== 'string' ||
      typeof candidate['message'] !== 'string' ||
      typeof candidate['read'] !== 'boolean' ||
      typeof candidate['type'] !== 'string' ||
      !VALID_NOTIFICATION_TYPES.has(candidate['type'] as Notification['type'])
    ) {
      return null;
    }

    const rawTimestamp = candidate['timestamp'];
    if (
      typeof rawTimestamp !== 'string' &&
      typeof rawTimestamp !== 'number' &&
      !(rawTimestamp instanceof Date)
    ) {
      return null;
    }

    const timestamp = new Date(rawTimestamp);
    if (Number.isNaN(timestamp.getTime())) {
      return null;
    }

    const link = isSafeInternalLink(candidate['link'])
      ? candidate['link'].trim()
      : undefined;

    return {
      id: candidate['id'],
      title: candidate['title'],
      message: candidate['message'],
      type: candidate['type'] as Notification['type'],
      timestamp,
      read: candidate['read'],
      link,
    };
  }

  private saveToStorage(notifications: Notification[]): void {
    if (!this.activeOwner) {
      return;
    }

    try {
      const envelope: StoredNotificationEnvelope = {
        owner: this.activeOwner,
        items: notifications.slice(0, NotificationService.MAX_NOTIFICATIONS),
      };
      this.storageService.setItem(
        NotificationService.STORAGE_KEY,
        JSON.stringify(envelope),
      );
    } catch {
      // Storage quota or unavailable storage should not break in-memory notifications
    }
  }

  private normalizeOwner(email: string | null | undefined): string | null {
    if (!email) {
      return null;
    }
    const normalized = email.trim().toLowerCase();
    return normalized.length > 0 ? normalized : null;
  }

  private generateId(): string {
    if (typeof globalThis.crypto?.randomUUID === 'function') {
      return `notif-${globalThis.crypto.randomUUID()}`;
    }
    this.idCounter += 1;
    return `notif-${Date.now()}-${this.idCounter}`;
  }

  // Current page without the modal outlet; home isn't worth linking back to
  private currentPage(): string | undefined {
    const tree = this.router.parseUrl(this.router.url);
    delete tree.root.children['modal'];
    tree.queryParams = {};
    const url = this.router.serializeUrl(tree);
    return url === '/' || url === '/home' ? undefined : url;
  }
}
