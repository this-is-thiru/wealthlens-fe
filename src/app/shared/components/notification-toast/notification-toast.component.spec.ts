import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NotificationToastComponent } from './notification-toast.component';
import { Notification } from '@services/notification.service';

describe('NotificationToastComponent', () => {
  let component: NotificationToastComponent;
  let fixture: ComponentFixture<NotificationToastComponent>;

  const makeNotification = (
    type: Notification['type'] = 'info',
  ): Notification => ({
    id: 'notif-1',
    type,
    title: 'Test Title',
    message: 'Test message',
    timestamp: new Date(),
    read: false,
  });

  beforeEach(async () => {
    vi.useFakeTimers();
    await TestBed.configureTestingModule({
      imports: [NotificationToastComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(NotificationToastComponent);
    component = fixture.componentInstance;
    component.notification = makeNotification('info');
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('should create with status role and accessible dismiss button', () => {
    expect(component).toBeTruthy();
    const el: HTMLElement = fixture.nativeElement;
    const region = el.querySelector('[role="status"]');
    expect(region).toBeTruthy();
    expect(region?.getAttribute('aria-live')).toBe('polite');

    const dismissBtn = el.querySelector('button');
    expect(dismissBtn?.getAttribute('type')).toBe('button');
    expect(dismissBtn?.getAttribute('aria-label')).toBe('Dismiss notification');
  });

  it('uses alert role, assertive live region, and danger tokens for error toasts', () => {
    // setInput() marks the view dirty; a direct property write is invisible to zoneless CD.
    fixture.componentRef.setInput('notification', makeNotification('error'));
    fixture.detectChanges();

    expect(component.ariaRole).toBe('alert');
    expect(component.ariaLive).toBe('assertive');
    expect(component.styles.bg).toBe('bg-danger/95');
    expect(component.styles.border).toBe('border-danger');
  });

  it('guards against double-close and emits close only once', () => {
    const closeSpy = vi.fn();
    component.close.subscribe(closeSpy);

    component.handleClose();
    component.handleClose();
    vi.advanceTimersByTime(500);

    expect(closeSpy).toHaveBeenCalledTimes(1);
  });

  it('clears pending auto-dismiss and exit timers on destroy without emitting', () => {
    const closeSpy = vi.fn();
    component.close.subscribe(closeSpy);

    component.handleClose();
    fixture.destroy();
    vi.advanceTimersByTime(6000);

    expect(closeSpy).not.toHaveBeenCalled();
  });
});
