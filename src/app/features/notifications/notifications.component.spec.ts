import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { providePrimeNG } from 'primeng/config';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NotificationsComponent } from './notifications.component';
import {
  Notification,
  NotificationService,
} from '@services/notification.service';

describe('NotificationsComponent', () => {
  let component: NotificationsComponent;
  let fixture: ComponentFixture<NotificationsComponent>;
  let notificationService: NotificationService;
  let router: Router;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [NotificationsComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideNoopAnimations(),
        providePrimeNG(),
      ],
    }).compileComponents();

    notificationService = TestBed.inject(NotificationService);
    router = TestBed.inject(Router);
    fixture = TestBed.createComponent(NotificationsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('disables Mark all as read when unread count is 0', () => {
    notificationService.syncForUser('user@wealthlens.com');
    notificationService.addNotification(
      'Uploaded',
      '10 trades',
      'success',
      '/portfolio',
    );
    notificationService.markAllAsRead();
    fixture.detectChanges();

    const buttons = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('button'),
    );
    const markAllBtn = buttons.find((b) =>
      b.textContent?.includes('Mark all as read'),
    );
    expect(markAllBtn).toBeTruthy();
    expect(markAllBtn?.disabled).toBe(true);
  });

  it('navigates only for safe internal links and blocks external URLs in open()', () => {
    const navSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const markSpy = vi.spyOn(notificationService, 'markAsRead');

    const safeNotif: Notification = {
      id: 'n-1',
      title: 'Safe',
      message: 'Internal',
      type: 'info',
      timestamp: new Date(),
      read: false,
      link: '/investments-tracking',
    };
    const unsafeNotif: Notification = {
      ...safeNotif,
      id: 'n-2',
      link: 'https://evil.example/phish',
    };

    component.open(safeNotif);
    expect(markSpy).toHaveBeenCalledWith('n-1');
    expect(navSpy).toHaveBeenCalledWith('/investments-tracking');

    navSpy.mockClear();
    component.open(unsafeNotif);
    expect(markSpy).toHaveBeenCalledWith('n-2');
    expect(navSpy).not.toHaveBeenCalled();
  });

  it('handles invalid Date values and formats older dates in en-IN locale', () => {
    expect(component.formatTimestamp(new Date('not-a-date'))).toBe(
      'Unknown time',
    );
    expect(component.formatTimestamp(new Date())).toBe('Just now');

    const older = new Date('2025-01-15T10:00:00Z');
    const formatted = component.formatTimestamp(older);
    expect(formatted).toContain('2025');
    expect(formatted).toContain('Jan');
  });
});
