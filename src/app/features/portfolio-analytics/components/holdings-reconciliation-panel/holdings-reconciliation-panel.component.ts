import { CommonModule, DecimalPipe } from '@angular/common';
import { Component, DestroyRef, Input, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { extractErrorMessage } from '@core/utils/http-error.util';
import { BadgeComponent } from '@shared/ui/badge/badge.component';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { EmptyStateComponent } from '@shared/ui/empty-state/empty-state.component';
import { SelectComponent } from '@shared/ui/select/select.component';
import {
  HoldingsReconciliation,
  ReconciliationBroker,
  ReconciliationCause,
  ReconciliationLine,
  ReconciliationStatus,
} from '../../models/portfolio-analytics-api.models';
import { PortfolioAnalyticsApiService } from '../../services/portfolio-analytics-api.service';

type StatusFilter = 'ALL' | ReconciliationStatus;

const MAX_RECONCILE_FILE_BYTES = 20 * 1024 * 1024;
const ALLOWED_EXTENSIONS = ['.xlsx', '.xls', '.csv'];

@Component({
  selector: 'app-holdings-reconciliation-panel',
  standalone: true,
  imports: [
    CommonModule,
    DecimalPipe,
    FormsModule,
    LucideIconsModule,
    BadgeComponent,
    ButtonComponent,
    EmptyStateComponent,
    SelectComponent,
  ],
  template: `
    <div class="space-y-6 animate-fade-in">
      <!-- Explicit read-only notice -->
      <div
        class="rounded-xl border border-blue-accent/30 bg-blue-accent/10 p-4 flex items-start gap-3"
      >
        <lucide-icon
          name="Shield"
          class="w-5 h-5 text-blue-accent shrink-0 mt-0.5"
          aria-hidden="true"
        ></lucide-icon>
        <div class="space-y-1 text-xs">
          <p class="font-semibold text-white">
            Read-only broker holdings check
          </p>
          <p class="text-text-secondary">
            Compares your broker&apos;s holdings statement against WealthLens
            open lots by quantity. Your portfolio is never modified and the
            uploaded file is not stored.
          </p>
        </div>
      </div>

      @if (isDemo) {
        <div
          class="rounded-xl border border-border bg-surface-alt p-6 text-center"
        >
          <ui-empty-state
            size="sm"
            icon="shield"
            title="Available for signed-in accounts"
            message="Sign in with a personal account to compare your Zerodha, Upstox, or FYERS holdings statement against your recorded lots."
          />
        </div>
      } @else {
        <!-- Upload form -->
        <section
          class="border border-border rounded-xl bg-surface-alt p-4 sm:p-5 space-y-4"
          aria-labelledby="recon-form-heading"
        >
          <h3
            id="recon-form-heading"
            class="text-xs font-bold text-white uppercase tracking-wider"
          >
            Upload Broker Holdings Statement
          </h3>

          <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
            <!-- Broker -->
            <div class="space-y-1.5">
              <label
                for="recon-broker"
                class="block text-xs font-medium text-text-secondary"
              >
                Broker
                <span class="text-danger">*</span>
              </label>
              <ui-select
                id="recon-broker"
                [options]="brokerOptions"
                [(ngModel)]="brokerName"
                ariaLabel="Broker"
              />
            </div>

            <!-- Account Holder -->
            <div class="space-y-1.5">
              <label
                for="recon-holder"
                class="block text-xs font-medium text-text-secondary"
              >
                Account Holder
                <span class="text-danger">*</span>
              </label>
              <input
                id="recon-holder"
                type="text"
                [(ngModel)]="accountHolder"
                list="recon-holders-list"
                placeholder="e.g. Self"
                class="w-full px-3 py-2 text-sm rounded-lg bg-surface-hover border border-border text-white placeholder-text-disabled focus:ring-1 focus:ring-accent focus:outline-none"
              />
              <datalist id="recon-holders-list">
                @for (holder of accountHolderSuggestions; track holder) {
                  <option [value]="holder"></option>
                }
              </datalist>
            </div>

            <!-- File input -->
            <div class="space-y-1.5">
              <label
                for="recon-file"
                class="block text-xs font-medium text-text-secondary"
              >
                Holdings Statement (.xlsx / .csv)
                <span class="text-danger">*</span>
              </label>
              <input
                id="recon-file"
                type="file"
                accept=".xlsx,.xls,.csv"
                (change)="onFileSelected($event)"
                class="w-full px-3 py-1.5 text-xs rounded-lg bg-surface-hover border border-border text-text-secondary file:mr-3 file:py-1 file:px-2.5 file:rounded-md file:border-0 file:bg-accent/15 file:text-accent file:font-semibold hover:file:bg-accent/25 focus:ring-1 focus:ring-accent focus:outline-none"
              />
            </div>
          </div>

          @if (validationError) {
            <div
              class="rounded-lg border border-danger/30 bg-danger/10 p-3 text-xs text-danger"
              role="alert"
            >
              {{ validationError }}
            </div>
          }

          @if (errorMessage(); as errorMessage) {
            <div
              class="rounded-lg border border-danger/30 bg-danger/10 p-3 flex flex-wrap items-center justify-between gap-3"
              role="alert"
            >
              <div class="flex items-center gap-2 text-xs text-danger">
                <lucide-icon
                  name="AlertCircle"
                  class="w-4 h-4 shrink-0"
                  aria-hidden="true"
                ></lucide-icon>
                <span>{{ errorMessage }}</span>
              </div>
              <ui-button
                variant="secondary"
                size="sm"
                [disabled]="loading()"
                (click)="submit()"
              >
                Retry
              </ui-button>
            </div>
          }

          <div class="flex flex-wrap items-center gap-2">
            <ui-button
              variant="primary"
              size="sm"
              [disabled]="loading()"
              (click)="submit()"
            >
              @if (loading()) {
                <lucide-icon
                  name="RotateCw"
                  class="w-3.5 h-3.5 animate-spin"
                ></lucide-icon>
                Reconciling...
              } @else {
                <lucide-icon
                  name="CheckCheck"
                  class="w-3.5 h-3.5"
                ></lucide-icon>
                Reconcile Holdings
              }
            </ui-button>
            <ui-button
              variant="secondary"
              size="sm"
              [disabled]="loading()"
              (click)="reset()"
            >
              Clear
            </ui-button>
          </div>
        </section>

        <!-- Results -->
        @if (result(); as result) {
          <section
            class="border border-border rounded-xl bg-surface-alt p-4 sm:p-5 space-y-4"
            aria-labelledby="recon-results-heading"
          >
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3
                  id="recon-results-heading"
                  class="text-sm font-semibold text-white"
                >
                  Reconciliation Report — {{ result.brokerName }} ({{
                    result.accountHolder
                  }})
                </h3>
                <p class="text-xs text-text-muted mt-0.5">
                  Statement date:
                  <span class="font-mono text-text-secondary">
                    {{ result.statementDate }}
                  </span>
                  · App recorded through:
                  <span class="font-mono text-text-secondary">
                    {{ result.recordedThrough || 'No trades recorded' }}
                  </span>
                </p>
              </div>
            </div>

            @if (isAppBehindStatement) {
              <div
                class="rounded-lg border border-warning/30 bg-warning/10 p-3 text-xs text-warning flex items-start gap-2"
              >
                <lucide-icon
                  name="AlertTriangle"
                  class="w-4 h-4 shrink-0 mt-0.5"
                  aria-hidden="true"
                ></lucide-icon>
                <span>
                  Your latest recorded trade for {{ result.brokerName }} ({{
                    result.recordedThrough
                  }}) is earlier than the statement date ({{
                    result.statementDate
                  }}). Missing trades between these dates may explain quantity
                  differences.
                </span>
              </div>
            }

            @if (result.tradeDatesAfterStatement.length > 0) {
              <div
                class="rounded-lg border border-blue-accent/30 bg-blue-accent/10 p-3 text-xs text-blue-accent flex items-start gap-2"
              >
                <lucide-icon
                  name="Info"
                  class="w-4 h-4 shrink-0 mt-0.5"
                  aria-hidden="true"
                ></lucide-icon>
                <span>
                  WealthLens already includes
                  {{ result.tradeDatesAfterStatement.length }} trade(s) dated
                  after the statement:
                  {{ result.tradeDatesAfterStatement.join(', ') }}.
                </span>
              </div>
            }

            <!-- Status Filter Pills -->
            <div class="flex flex-wrap items-center gap-2">
              @for (pill of statusPills; track pill.value) {
                <button
                  type="button"
                  (click)="statusFilter.set(pill.value)"
                  class="px-3 py-1 rounded-full text-xs font-semibold border transition-colors"
                  [ngClass]="
                    statusFilter() === pill.value
                      ? 'bg-accent/15 text-accent border-accent/40'
                      : 'bg-surface text-text-secondary border-border hover:text-white'
                  "
                >
                  {{ pill.label }} ({{ countFor(pill.value) }})
                </button>
              }
            </div>

            <!-- Discrepancy Table -->
            @if (filteredLines.length === 0) {
              <ui-empty-state
                size="sm"
                icon="check-circle-2"
                title="No holdings in this status"
                message="Try selecting another status filter above."
              />
            } @else {
              <div class="overflow-x-auto rounded-xl border border-divider">
                <table class="w-full text-xs text-left">
                  <thead class="bg-surface text-text-muted uppercase text-2xs">
                    <tr>
                      <th scope="col" class="px-3 py-2.5">Instrument / ISIN</th>
                      <th scope="col" class="px-3 py-2.5">Status</th>
                      <th scope="col" class="px-3 py-2.5 text-right">
                        Broker Qty
                      </th>
                      <th scope="col" class="px-3 py-2.5 text-right">
                        App Qty
                      </th>
                      <th scope="col" class="px-3 py-2.5 text-right">Gap</th>
                      <th scope="col" class="px-3 py-2.5 text-right">
                        Avg Price (Broker / App)
                      </th>
                      <th scope="col" class="px-3 py-2.5">Last Trade</th>
                      <th scope="col" class="px-3 py-2.5 text-right">Row</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-divider">
                    @for (
                      line of filteredLines;
                      track trackLine($index, line)
                    ) {
                      <tr class="hover:bg-surface/40">
                        <td class="px-3 py-2.5">
                          <div class="font-semibold text-white">
                            {{
                              line.stockCode ||
                                line.broker?.name ||
                                'Unregistered'
                            }}
                          </div>
                          @if (line.broker?.isin) {
                            <div class="text-2xs text-text-muted font-mono">
                              {{ line.broker?.isin }}
                            </div>
                          }
                          @if (line.isinNotice) {
                            <div
                              role="status"
                              class="mt-1 inline-flex items-start gap-1 rounded border border-warning/30 bg-warning/10 px-1.5 py-0.5 text-2xs text-warning"
                            >
                              <lucide-icon
                                name="AlertTriangle"
                                class="w-3 h-3 shrink-0 mt-0.5"
                                aria-hidden="true"
                              ></lucide-icon>
                              <span>{{ line.isinNotice }}</span>
                            </div>
                          }
                        </td>
                        <td class="px-3 py-2.5">
                          <ui-badge [tone]="badgeTone(line.status)">
                            {{ statusLabel(line.status) }}
                          </ui-badge>
                          @if (line.likelyCauses?.length) {
                            <div class="mt-1 flex flex-wrap gap-1">
                              @for (cause of line.likelyCauses; track cause) {
                                <ui-badge [tone]="causeTone(cause)">
                                  {{ causeLabel(cause) }}
                                </ui-badge>
                              }
                            </div>
                          }
                        </td>
                        <td
                          class="px-3 py-2.5 text-right text-text-secondary tabular-nums"
                        >
                          {{
                            line.broker
                              ? (line.broker.quantity | number: '1.0-4')
                              : '—'
                          }}
                        </td>
                        <td
                          class="px-3 py-2.5 text-right text-text-secondary tabular-nums"
                        >
                          <div>
                            {{
                              line.app
                                ? (line.app.openQuantity | number: '1.0-4')
                                : '—'
                            }}
                          </div>
                          @if (
                            line.app &&
                            line.app.replayedQuantity !== null &&
                            line.app.replayedQuantity !== undefined &&
                            line.app.replayedQuantity !== line.app.openQuantity
                          ) {
                            <div class="text-2xs text-warning">
                              Replayed:
                              {{ line.app.replayedQuantity | number: '1.0-4' }}
                            </div>
                          }
                        </td>
                        <td
                          class="px-3 py-2.5 text-right font-semibold tabular-nums"
                          [ngClass]="
                            line.quantityGap === null || line.quantityGap === 0
                              ? 'text-text-muted'
                              : line.quantityGap > 0
                                ? 'text-warning'
                                : 'text-danger'
                          "
                        >
                          @if (line.quantityGap !== null) {
                            {{ line.quantityGap > 0 ? '+' : ''
                            }}{{ line.quantityGap | number: '1.0-4' }}
                          } @else {
                            —
                          }
                        </td>
                        <td
                          class="px-3 py-2.5 text-right text-text-secondary tabular-nums"
                        >
                          <div>
                            B:
                            {{
                              line.broker?.averagePrice !== null &&
                              line.broker?.averagePrice !== undefined
                                ? '₹' +
                                  (line.broker?.averagePrice | number: '1.2-2')
                                : '—'
                            }}
                          </div>
                          <div class="text-text-muted">
                            A:
                            {{
                              line.app?.averagePrice !== null &&
                              line.app?.averagePrice !== undefined
                                ? '₹' +
                                  (line.app?.averagePrice | number: '1.2-2')
                                : '—'
                            }}
                          </div>
                        </td>
                        <td
                          class="px-3 py-2.5 font-mono text-text-muted whitespace-nowrap"
                        >
                          {{ line.app?.lastTrade || '—' }}
                        </td>
                        <td
                          class="px-3 py-2.5 text-right font-mono text-text-muted"
                        >
                          {{ line.broker ? line.broker.row : '—' }}
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            }
          </section>
        }
      }
    </div>
  `,
})
export class HoldingsReconciliationPanelComponent {
  private readonly api = inject(PortfolioAnalyticsApiService);
  private readonly destroyRef = inject(DestroyRef);

  @Input() accountHolderSuggestions: string[] = [];
  @Input() isDemo = false;

  readonly brokerOptions: { label: string; value: ReconciliationBroker }[] = [
    { label: 'Zerodha', value: 'ZERODHA' },
    { label: 'Upstox', value: 'UPSTOX' },
    { label: 'FYERS', value: 'FYERS' },
  ];

  readonly statusPills: { label: string; value: StatusFilter }[] = [
    { label: 'All', value: 'ALL' },
    { label: 'Equal', value: 'EQUAL' },
    { label: 'Qty Differs', value: 'QUANTITY_DIFFERS' },
    { label: 'Only at Broker', value: 'ONLY_AT_BROKER' },
    { label: 'Only in App', value: 'ONLY_IN_APP' },
    { label: 'Unregistered ISIN', value: 'UNREGISTERED' },
  ];

  brokerName: ReconciliationBroker = 'ZERODHA';
  accountHolder = '';
  selectedFile: File | null = null;

  readonly loading = signal(false);
  validationError: string | null = null;
  readonly errorMessage = signal<string | null>(null);
  readonly result = signal<HoldingsReconciliation | null>(null);
  readonly statusFilter = signal<StatusFilter>('ALL');

  get isAppBehindStatement(): boolean {
    const result = this.result();
    if (!result?.recordedThrough || !result?.statementDate) {
      return false;
    }
    return result.recordedThrough < result.statementDate;
  }

  get filteredLines(): ReconciliationLine[] {
    const result = this.result();
    if (!result) {
      return [];
    }
    const filter = this.statusFilter();
    if (filter === 'ALL') {
      return result.lines;
    }
    return result.lines.filter((l) => l.status === filter);
  }

  onFileSelected(event: Event): void {
    this.validationError = null;
    this.errorMessage.set(null);
    const input = event.target as HTMLInputElement | null;
    const file = input?.files?.[0] ?? null;
    if (!file) {
      this.selectedFile = null;
      return;
    }
    const lowerName = file.name.toLowerCase();
    const hasAllowedExt = ALLOWED_EXTENSIONS.some((ext) =>
      lowerName.endsWith(ext),
    );
    if (!hasAllowedExt) {
      this.selectedFile = null;
      this.validationError =
        'Unsupported file type. Upload a .xlsx, .xls, or .csv holdings statement.';
      return;
    }
    if (file.size === 0) {
      this.selectedFile = null;
      this.validationError = 'The selected file is empty.';
      return;
    }
    if (file.size > MAX_RECONCILE_FILE_BYTES) {
      this.selectedFile = null;
      this.validationError = 'File exceeds the 20 MB maximum upload size.';
      return;
    }
    this.selectedFile = file;
  }

  submit(): void {
    this.validationError = null;
    this.errorMessage.set(null);

    if (!this.accountHolder.trim()) {
      this.validationError =
        'Account Holder is required (broker statements do not include the holder name).';
      return;
    }
    if (!this.selectedFile) {
      this.validationError =
        'Please select a broker holdings statement file to reconcile.';
      return;
    }

    this.loading.set(true);
    this.api
      .reconcileHoldings(
        this.brokerName,
        this.accountHolder.trim(),
        this.selectedFile,
      )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.result.set(res);
          this.statusFilter.set('ALL');
          this.loading.set(false);
        },
        error: (err) => {
          this.errorMessage.set(
            extractErrorMessage(
              err,
              'Failed to reconcile holdings statement. Please verify the file and try again.',
            ),
          );
          this.loading.set(false);
        },
      });
  }

  reset(): void {
    this.accountHolder = '';
    this.selectedFile = null;
    this.validationError = null;
    this.errorMessage.set(null);
    this.result.set(null);
    this.statusFilter.set('ALL');
  }

  countFor(filter: StatusFilter): number {
    const result = this.result();
    if (!result) {
      return 0;
    }
    if (filter === 'ALL') {
      return result.lines.length;
    }
    return result.lines.filter((l) => l.status === filter).length;
  }

  badgeTone(
    status: ReconciliationStatus,
  ): 'accent' | 'warning' | 'danger' | 'info' | 'neutral' {
    switch (status) {
      case 'EQUAL':
        return 'accent';
      case 'QUANTITY_DIFFERS':
        return 'warning';
      case 'ONLY_AT_BROKER':
      case 'ONLY_IN_APP':
        return 'danger';
      case 'UNREGISTERED':
      default:
        return 'neutral';
    }
  }

  statusLabel(status: ReconciliationStatus): string {
    switch (status) {
      case 'EQUAL':
        return 'Equal';
      case 'QUANTITY_DIFFERS':
        return 'Qty Differs';
      case 'ONLY_AT_BROKER':
        return 'Only at Broker';
      case 'ONLY_IN_APP':
        return 'Only in App';
      case 'UNREGISTERED':
        return 'Unregistered ISIN';
    }
  }

  causeTone(cause: ReconciliationCause): 'warning' | 'info' | 'neutral' {
    switch (cause) {
      case 'PENDING_ROW':
      case 'ACTION_NOT_APPLIED':
        return 'warning';
      case 'V1_OR_FLOWLESS_TRADE':
      case 'TRANSFER_NOT_RECORDED':
        return 'info';
      case 'UNEXPLAINED':
      default:
        return 'neutral';
    }
  }

  causeLabel(cause: ReconciliationCause): string {
    switch (cause) {
      case 'PENDING_ROW':
        return 'Pending row';
      case 'V1_OR_FLOWLESS_TRADE':
        return 'V1 / flowless trade';
      case 'ACTION_NOT_APPLIED':
        return 'Action not applied';
      case 'TRANSFER_NOT_RECORDED':
        return 'Transfer not recorded';
      case 'UNEXPLAINED':
        return 'Unexplained';
    }
  }

  trackLine(index: number, line: ReconciliationLine): string {
    return `${line.stockCode ?? line.broker?.isin ?? 'line'}-${index}`;
  }
}
