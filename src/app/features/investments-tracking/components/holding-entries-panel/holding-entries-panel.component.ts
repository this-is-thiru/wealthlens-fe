import { DecimalPipe } from '@angular/common';
import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription } from 'rxjs';
import { extractErrorMessage } from '@core/utils/http-error.util';
import { AlertComponent } from '@shared/ui/alert/alert.component';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { EmptyStateComponent } from '@shared/ui/empty-state/empty-state.component';
import { HoldingEntryResponse } from '../../models/holding-entry.model';
import { PortfolioWorkflowsService } from '../../services/portfolio-workflows.service';

const PAGE_SIZE = 25;

const REASON_LABELS: Record<string, string> = {
  OPENING_POSITION: 'Opening position',
  IPO_CREDIT: 'IPO shares received',
  ESOP_CREDIT: 'Employee shares received',
};

/** Read-only list of every change to the user's holdings, newest first. */
@Component({
  selector: 'app-holding-entries-panel',
  standalone: true,
  imports: [DecimalPipe, AlertComponent, ButtonComponent, EmptyStateComponent],
  templateUrl: './holding-entries-panel.component.html',
})
export class HoldingEntriesPanelComponent implements OnInit {
  private readonly workflows = inject(PortfolioWorkflowsService);
  private readonly destroyRef = inject(DestroyRef);
  private request?: Subscription;

  readonly entries = signal<HoldingEntryResponse[]>([]);
  readonly page = signal(0);
  readonly totalPages = signal(1);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  ngOnInit(): void {
    this.load(0);
  }

  refresh(): void {
    this.load(this.page());
  }

  load(page: number): void {
    this.request?.unsubscribe();
    this.loading.set(true);
    this.error.set(null);
    this.request = this.workflows
      .getHoldingEntries(page, PAGE_SIZE)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.loading.set(false);
          this.entries.set(res.content);
          this.page.set(res.page.number);
          this.totalPages.set(Math.max(1, res.page.totalPages));
        },
        error: (err) => {
          this.loading.set(false);
          this.error.set(
            extractErrorMessage(err, 'Could not load holding history.'),
          );
        },
      });
  }

  describe(entry: HoldingEntryResponse): string {
    if (entry.kind === 'TRANSFER') return 'Moved between your brokers';
    const received = entry.direction === 'CREDIT';
    if (entry.kind === 'TRADE') {
      if (entry.corporateActionType) {
        const action = entry.corporateActionType
          .replace(/_/g, ' ')
          .toLowerCase();
        return `${received ? 'Added' : 'Removed'} by ${action}`;
      }
      return received ? 'Bought' : 'Sold';
    }
    return (
      REASON_LABELS[entry.reasonCode ?? ''] ??
      (received ? 'Gift received' : 'Gift given')
    );
  }

  brokerText(entry: HoldingEntryResponse): string {
    return entry.kind === 'TRANSFER'
      ? `${entry.fromBroker ?? '—'} → ${entry.toBroker ?? '—'}`
      : (entry.brokerName ?? '—');
  }
}
