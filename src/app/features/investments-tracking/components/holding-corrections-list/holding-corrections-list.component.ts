import {
  Component,
  Input,
  OnInit,
  OnDestroy,
  ChangeDetectorRef,
  inject,
} from '@angular/core';
import { CommonModule, DecimalPipe } from '@angular/common';
import { Subscription } from 'rxjs';
import { finalize } from 'rxjs/operators';
import { HoldingCorrectionResponse } from '@models/holding-correction.model';
import { PendingTradeService } from '../../services/pending-trade.service';
import { describeHttpError } from '../../services/corporate-action.service';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { AlertComponent } from '@shared/ui/alert/alert.component';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { EmptyStateComponent } from '@shared/ui/empty-state/empty-state.component';

/** Net realised-gain delta across every tax year present in both snapshots. */
function realisedGainDelta(correction: HoldingCorrectionResponse): number {
  const years = new Set([
    ...Object.keys(correction.realisedGainBefore ?? {}),
    ...Object.keys(correction.realisedGainAfter ?? {}),
  ]);
  let delta = 0;
  for (const year of years) {
    const before = correction.realisedGainBefore?.[year] ?? 0;
    const after = correction.realisedGainAfter?.[year] ?? 0;
    delta += after - before;
  }
  return delta;
}

@Component({
  selector: 'app-holding-corrections-list',
  standalone: true,
  imports: [
    CommonModule,
    DecimalPipe,
    LucideIconsModule,
    AlertComponent,
    ButtonComponent,
    EmptyStateComponent,
  ],
  templateUrl: './holding-corrections-list.component.html',
})
export class HoldingCorrectionsListComponent implements OnInit, OnDestroy {
  @Input() userEmail = '';

  private readonly pendingTradeService = inject(PendingTradeService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly subscriptions = new Subscription();

  readonly pageSize = 20;

  corrections: HoldingCorrectionResponse[] = [];
  page = 0;
  totalElements = 0;
  totalPages = 0;

  loading = false;
  loadError: string | null = null;

  ngOnInit(): void {
    this.loadPage(0);
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  refresh(): void {
    this.loadPage(this.page);
  }

  loadPage(targetPage: number): void {
    this.loading = true;
    this.loadError = null;
    this.cdr.markForCheck();

    const sub = this.pendingTradeService
      .getHoldingCorrections(targetPage, this.pageSize)
      .pipe(
        finalize(() => {
          this.loading = false;
          this.cdr.markForCheck();
        }),
      )
      .subscribe({
        next: (res) => {
          this.corrections = res?.content ?? [];
          this.page = res?.page?.number ?? targetPage;
          this.totalElements =
            res?.page?.totalElements ?? this.corrections.length;
          this.totalPages =
            res?.page?.totalPages ?? (this.totalElements > 0 ? 1 : 0);
        },
        error: (err) => {
          this.loadError = describeHttpError(
            err,
            'Holding corrections could not be loaded. Please try again.',
          );
        },
      });
    this.subscriptions.add(sub);
  }

  quantityDelta(correction: HoldingCorrectionResponse): number {
    return correction.quantityAfter - correction.quantityBefore;
  }

  realisedGainDelta(correction: HoldingCorrectionResponse): number {
    return realisedGainDelta(correction);
  }

  trackById(_index: number, correction: HoldingCorrectionResponse): string {
    return correction.id;
  }
}
