import {
  Component,
  EventEmitter,
  Input,
  OnDestroy,
  OnInit,
  Output,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { Notification } from '@services/notification.service';

@Component({
  selector: 'app-notification-toast',
  standalone: true,
  imports: [CommonModule, LucideIconsModule],
  templateUrl: './notification-toast.component.html',
  styleUrl: './notification-toast.component.css',
})
export class NotificationToastComponent implements OnInit, OnDestroy {
  @Input() notification!: Notification;
  @Input() index = 0;
  @Output() close = new EventEmitter<void>();

  isExiting = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private exitTimer: ReturnType<typeof setTimeout> | null = null;

  ngOnInit(): void {
    this.timer = setTimeout(() => {
      this.handleClose();
    }, 5000);
  }

  ngOnDestroy(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    if (this.exitTimer) {
      clearTimeout(this.exitTimer);
      this.exitTimer = null;
    }
  }

  handleClose(): void {
    if (this.isExiting) {
      return;
    }
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.isExiting = true;
    this.exitTimer = setTimeout(() => {
      this.exitTimer = null;
      this.close.emit();
    }, 300);
  }

  get ariaRole(): 'alert' | 'status' {
    return this.notification?.type === 'error' ? 'alert' : 'status';
  }

  get ariaLive(): 'assertive' | 'polite' {
    return this.notification?.type === 'error' ? 'assertive' : 'polite';
  }

  get styles(): { bg: string; border: string; icon: string } {
    switch (this.notification?.type) {
      case 'success':
        return {
          bg: 'bg-accent/95',
          border: 'border-accent',
          icon: 'check-circle-2',
        };
      case 'error':
        return {
          bg: 'bg-danger/95',
          border: 'border-danger',
          icon: 'x-circle',
        };
      case 'warning':
        return {
          bg: 'bg-warning/95',
          border: 'border-warning',
          icon: 'alert-triangle',
        };
      case 'info':
      default:
        return {
          bg: 'bg-blue-accent/95',
          border: 'border-blue-accent',
          icon: 'info',
        };
    }
  }
}
