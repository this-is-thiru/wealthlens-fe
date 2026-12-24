import { Component, inject, signal, DestroyRef, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { extractErrorMessage } from '@core/utils/http-error.util';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';
import { AdminInstrumentsService } from '../../services/admin-instruments.service';
import { InstrumentMaturity } from '../../models/admin-instruments.model';

@Component({
  selector: 'app-maturities',
  template: `
    <section
      class="rounded-xl border border-divider bg-surface p-6 space-y-4 text-text-primary"
    >
      <h2 class="font-semibold text-lg">Instrument maturities</h2>
      <form
        #form
        class="flex flex-wrap items-end gap-3 text-sm"
        (submit)="
          $event.preventDefault(); register(code.value, day.value, form)
        "
      >
        <label>
          Stock code
          <input
            required
            #code
            class="block mt-1 rounded-lg border border-divider bg-surface-input p-2"
            [disabled]="saving()"
          />
        </label>
        <label>
          Maturity date
          <input
            required
            #day
            type="date"
            class="block mt-1 rounded-lg border border-divider bg-surface-input p-2"
            [disabled]="saving()"
          />
        </label>
        <button
          class="rounded-lg bg-accent px-4 py-2 text-white disabled:opacity-50"
          [disabled]="busy() || saving()"
        >
          Register maturity
        </button>
      </form>
      <p role="status">{{ message() }}</p>
      @if (error()) {
        <p role="alert">
          {{ error() }}
          <button class="text-accent" (click)="load(page())">Retry</button>
        </p>
      } @else if (busy()) {
        <p>Loading maturities…</p>
      } @else {
        <table class="w-full text-sm text-left">
          <thead>
            <tr>
              <th>Stock code</th>
              <th>Maturity date</th>
            </tr>
          </thead>
          <tbody>
            @for (row of rows(); track row.stockCode) {
              <tr class="border-t border-divider">
                <td class="py-3">{{ row.stockCode }}</td>
                <td>{{ row.maturesOn }}</td>
              </tr>
            } @empty {
              <tr><td colspan="2">No maturities registered.</td></tr>
            }
          </tbody>
        </table>
        @if (pages() > 1) {
          <div class="flex justify-end gap-4 text-sm">
            <button
              class="text-accent disabled:opacity-40"
              [disabled]="saving() || page() === 0"
              (click)="load(page() - 1)"
            >
              Previous
            </button>
            Page {{ page() + 1 }} of {{ pages() }}
            <button
              class="text-accent disabled:opacity-40"
              [disabled]="saving() || page() + 1 >= pages()"
              (click)="load(page() + 1)"
            >
              Next
            </button>
          </div>
        }
      }
    </section>
  `,
})
export class MaturitiesComponent implements OnInit {
  private readonly api = inject(AdminInstrumentsService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly destroyRef = inject(DestroyRef);
  readonly rows = signal<InstrumentMaturity[]>([]);
  readonly busy = signal(false);
  readonly saving = signal(false);
  readonly message = signal('');
  readonly error = signal('');
  readonly page = signal(0);
  readonly pages = signal(0);
  ngOnInit() {
    this.load(0);
  }
  load(page: number) {
    this.busy.set(true);
    this.error.set('');
    this.api
      .getMaturities(page)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.rows.set(res.content);
          this.page.set(res.page?.number ?? page);
          this.pages.set(res.page?.totalPages ?? 0);
          this.busy.set(false);
        },
        error: (err) => {
          this.error.set(
            extractErrorMessage(err, 'Unable to load maturities.'),
          );
          this.busy.set(false);
        },
      });
  }
  async register(code: string, maturesOn: string, form: HTMLFormElement) {
    const stockCode = code.trim();
    if (!stockCode || !maturesOn) {
      this.message.set('Enter a stock code and maturity date.');
      return;
    }
    if (this.busy() || this.saving()) return;
    this.saving.set(true);
    this.message.set('');
    const confirmed = await this.confirmDialog.confirm({
      title: 'Register maturity',
      message: `Register ${maturesOn} as the maturity date for ${stockCode}?`,
      tone: 'accent',
      confirmLabel: 'Register',
      cancelLabel: 'Cancel',
    });
    if (!confirmed || this.destroyRef.destroyed) {
      this.saving.set(false);
      return;
    }
    this.api
      .registerMaturity({ stockCode, maturesOn })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (report) => {
          this.message.set(
            report.created.length
              ? `Registered ${stockCode}.`
              : `${stockCode} already has this maturity date.`,
          );
          this.saving.set(false);
          form.reset();
          this.load(0);
        },
        error: (err) => {
          this.message.set(
            extractErrorMessage(err, 'Unable to register maturity.'),
          );
          this.saving.set(false);
        },
      });
  }
}
