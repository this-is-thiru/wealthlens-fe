import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  Output,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { PrivacyNotice } from '../../models/privacy-notice.model';
import { ModalComponent } from '@shared/ui/modal/modal.component';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { AlertComponent } from '@shared/ui/alert/alert.component';
import { SpinnerComponent } from '@shared/ui/spinner/spinner.component';

@Component({
  selector: 'app-privacy-notice-modal',
  standalone: true,
  imports: [
    CommonModule,
    ModalComponent,
    ButtonComponent,
    AlertComponent,
    SpinnerComponent,
  ],
  templateUrl: './privacy-notice-modal.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PrivacyNoticeModalComponent {
  @Input() open = false;
  @Input() notice: PrivacyNotice | null = null;
  @Input() loading = false;
  @Input() error = false;

  @Output() closed = new EventEmitter<void>();
  @Output() retry = new EventEmitter<void>();

  onClose(): void {
    this.closed.emit();
  }

  onRetry(): void {
    this.retry.emit();
  }

  /**
   * Formats an ISO-8601 period (e.g. `P3Y`, `P18M`, `P1Y6M`, `P30D`) into readable text.
   * Falls back to the raw value if the format is unrecognized.
   */
  formatPurposeLapse(period: string | null | undefined): string {
    if (!period) return '';
    const match = /^P(?:(\d+)Y)?(?:(\d+)M)?(?:(\d+)D)?$/i.exec(period.trim());
    if (!match) return period;

    const parts: string[] = [];
    const years = match[1] ? Number.parseInt(match[1], 10) : 0;
    const months = match[2] ? Number.parseInt(match[2], 10) : 0;
    const days = match[3] ? Number.parseInt(match[3], 10) : 0;

    if (years > 0) parts.push(`${years} ${years === 1 ? 'year' : 'years'}`);
    if (months > 0)
      parts.push(`${months} ${months === 1 ? 'month' : 'months'}`);
    if (days > 0) parts.push(`${days} ${days === 1 ? 'day' : 'days'}`);

    return parts.length > 0 ? parts.join(', ') : period;
  }
}
