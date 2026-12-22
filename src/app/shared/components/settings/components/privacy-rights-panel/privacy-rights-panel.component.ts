import { CommonModule } from '@angular/common';
import {
  Component,
  DestroyRef,
  Input,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { extractErrorMessage } from '@core/utils/http-error.util';
import { PrivacyNotice } from '@features/auth/models/privacy-notice.model';
import { AuthService } from '@services/auth.service';
import { NotificationService } from '@services/notification.service';
import { ExpansionPanelComponent } from '@shared/components/expansion-panel/expansion-panel.component';
import { BadgeComponent } from '@shared/ui/badge/badge.component';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { EmptyStateComponent } from '@shared/ui/empty-state/empty-state.component';
import {
  GrievanceReceipt,
  UserBreachNotice,
} from '../../models/privacy-settings.models';
import {
  DEFAULT_BUSINESS_TIME_ZONE,
  PrivacySettingsService,
  formatUtcInZone,
} from '../../services/privacy-settings.service';

@Component({
  selector: 'app-privacy-rights-panel',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    LucideIconsModule,
    ExpansionPanelComponent,
    BadgeComponent,
    ButtonComponent,
    EmptyStateComponent,
  ],
  template: `
    <div class="space-y-6 animate-fade-in">
      <!-- 1. PRIVACY NOTICE & RIGHTS -->
      <app-expansion-panel
        [title]="'Privacy Notice & DPDP Rights'"
        [subtitle]="'Your rights under the Digital Personal Data Protection Act, 2023'"
        [titleIcon]="'Shield'"
        [iconBgClass]="'bg-gradient-to-br from-accent to-accent-hover p-2 rounded-lg text-white'"
        [isExpanded]="true"
      >
        @if (noticeLoading()) {
          <p
            class="text-xs text-text-secondary flex items-center gap-2"
            role="status"
            aria-live="polite"
          >
            <lucide-icon
              name="RotateCw"
              class="w-3.5 h-3.5 animate-spin text-accent"
              aria-hidden="true"
            ></lucide-icon>
            Loading privacy notice...
          </p>
        } @else if (noticeError(); as noticeError) {
          <div
            class="rounded-xl border border-danger/30 bg-danger/10 p-3 flex flex-wrap items-center justify-between gap-3"
            role="alert"
          >
            <span class="text-xs text-danger">{{ noticeError }}</span>
            <ui-button variant="secondary" size="sm" (click)="loadNotice()">
              Retry
            </ui-button>
          </div>
        } @else if (privacyNotice(); as privacyNotice) {
          <div class="space-y-4">
            <div
              class="flex flex-wrap items-center justify-between gap-3 text-xs text-text-secondary"
            >
              <div class="flex flex-wrap items-center gap-3">
                <span>
                  Data Protection Contact:
                  <strong class="text-white">
                    {{ privacyNotice.contact }}
                  </strong>
                </span>
                <span>
                  Grievance SLA:
                  <strong class="text-white">
                    {{ privacyNotice.grievanceResponseDays }} days
                  </strong>
                </span>
                <ui-badge tone="neutral">
                  Version {{ privacyNotice.version.slice(0, 12) }}
                </ui-badge>
              </div>
              <a
                [href]="privacyNoticeUrl"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Open printable Privacy Notice (opens in a new tab)"
                class="inline-flex items-center gap-1.5 text-accent font-semibold hover:underline"
              >
                <lucide-icon
                  name="Globe"
                  class="w-3.5 h-3.5"
                  aria-hidden="true"
                ></lucide-icon>
                Open Printable Privacy Notice
                <lucide-icon
                  name="ArrowRight"
                  class="w-3.5 h-3.5"
                  aria-hidden="true"
                ></lucide-icon>
              </a>
            </div>

            @if (privacyNotice.rights.length > 0) {
              <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                @for (r of privacyNotice.rights; track r.right) {
                  <div
                    class="rounded-xl border border-divider bg-surface-alt p-3.5 space-y-1"
                  >
                    <div class="flex items-center justify-between gap-2">
                      <h3 class="text-xs font-semibold text-white">
                        {{ r.right }}
                      </h3>
                      <ui-badge tone="info">{{ r.section }}</ui-badge>
                    </div>
                    <p class="text-xs text-text-secondary">{{ r.means }}</p>
                  </div>
                }
              </div>
            }
          </div>
        }
      </app-expansion-panel>

      <!-- 2. DPDP PERSONAL DATA BREACH NOTICES -->
      <app-expansion-panel
        [title]="'Personal Data Breach Notices'"
        [subtitle]="'Official DPDP breach intimations sent to your account (Rules r.7(1))'"
        [titleIcon]="'AlertTriangle'"
        [iconBgClass]="'bg-warning/20 p-2 rounded-lg text-warning'"
        [isExpanded]="true"
      >
        @if (breachesLoading()) {
          <p
            class="text-xs text-text-secondary flex items-center gap-2"
            role="status"
            aria-live="polite"
          >
            <lucide-icon
              name="RotateCw"
              class="w-3.5 h-3.5 animate-spin text-accent"
              aria-hidden="true"
            ></lucide-icon>
            Checking breach notices...
          </p>
        } @else if (breachesError(); as breachesError) {
          <div
            class="rounded-xl border border-danger/30 bg-danger/10 p-3 flex flex-wrap items-center justify-between gap-3"
            role="alert"
          >
            <span class="text-xs text-danger">{{ breachesError }}</span>
            <ui-button
              variant="secondary"
              size="sm"
              (click)="loadBreachNotices()"
            >
              Retry
            </ui-button>
          </div>
        } @else if (breachNotices().length === 0) {
          <ui-empty-state
            size="sm"
            icon="shield"
            title="No personal data breach notices"
            message="If any personal data breach ever affects your account, an official DPDP intimation will appear here."
          />
        } @else {
          <div class="space-y-3">
            @for (notice of breachNotices(); track notice.id) {
              <article
                class="rounded-xl border border-warning/30 bg-warning/5 p-4 space-y-3 text-xs"
              >
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <ui-badge tone="warning">DPDP Breach Notice</ui-badge>
                  <span class="text-text-muted font-mono">
                    Posted: {{ formatDate(notice.postedAt) }}
                  </span>
                </div>
                <dl class="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <dt
                      class="text-2xs uppercase tracking-wider text-text-muted font-semibold"
                    >
                      What happened
                    </dt>
                    <dd class="text-white mt-0.5">
                      {{ notice.text.description }}
                    </dd>
                  </div>
                  <div>
                    <dt
                      class="text-2xs uppercase tracking-wider text-text-muted font-semibold"
                    >
                      Likely consequences
                    </dt>
                    <dd class="text-text-secondary mt-0.5">
                      {{ notice.text.consequences }}
                    </dd>
                  </div>
                  <div>
                    <dt
                      class="text-2xs uppercase tracking-wider text-text-muted font-semibold"
                    >
                      Mitigation taken
                    </dt>
                    <dd class="text-text-secondary mt-0.5">
                      {{ notice.text.mitigation }}
                    </dd>
                  </div>
                  <div>
                    <dt
                      class="text-2xs uppercase tracking-wider text-text-muted font-semibold"
                    >
                      Recommended safety measures
                    </dt>
                    <dd class="text-text-secondary mt-0.5">
                      {{ notice.text.safetyMeasures }}
                    </dd>
                  </div>
                </dl>
                <div class="pt-2 border-t border-divider text-text-muted">
                  Contact:
                  <span class="text-white font-medium">
                    {{ notice.contact }}
                  </span>
                </div>
              </article>
            }
          </div>
        }
      </app-expansion-panel>

      <!-- 3. GRIEVANCE REDRESSAL (DPDP s.13) -->
      <app-expansion-panel
        [title]="'Grievance Redressal'"
        [subtitle]="'Raise a privacy grievance and track responses (DPDP Act s.13)'"
        [titleIcon]="'FileText'"
        [iconBgClass]="'bg-gradient-to-br from-accent to-accent-hover p-2 rounded-lg text-white'"
        [isExpanded]="true"
      >
        <div class="space-y-6">
          <form (ngSubmit)="submitGrievance()" class="space-y-3">
            <label
              for="grievance-text"
              class="block text-sm font-medium text-text-secondary"
            >
              Describe your privacy grievance
            </label>
            <textarea
              id="grievance-text"
              name="grievanceText"
              rows="3"
              [ngModel]="grievanceText()"
              (ngModelChange)="grievanceText.set($event)"
              (ngModelChange)="grievanceValidationError = null"
              placeholder="Explain your privacy question, data correction request, or concern..."
              class="w-full px-3 py-2 text-sm rounded-xl bg-surface-hover border border-border text-white placeholder-text-disabled focus:ring-1 focus:ring-accent focus:outline-none"
            ></textarea>

            @if (grievanceValidationError) {
              <div
                class="rounded-lg border border-danger/30 bg-danger/10 p-2.5 text-xs text-danger"
                role="alert"
              >
                {{ grievanceValidationError }}
              </div>
            }

            @if (grievanceSubmitError(); as grievanceSubmitError) {
              <div
                class="rounded-lg border border-danger/30 bg-danger/10 p-2.5 text-xs text-danger"
                role="alert"
              >
                {{ grievanceSubmitError }}
              </div>
            }

            <div class="flex items-center justify-end">
              <ui-button
                type="submit"
                variant="primary"
                size="sm"
                [loading]="isSubmittingGrievance()"
                [disabled]="isSubmittingGrievance() || isDemo"
              >
                Submit Grievance
              </ui-button>
            </div>
          </form>

          <div class="border-t border-divider pt-4 space-y-3">
            <h3
              class="text-xs font-bold uppercase tracking-wider text-text-secondary"
            >
              Your Grievances
            </h3>

            @if (grievancesLoading()) {
              <p
                class="text-xs text-text-secondary flex items-center gap-2"
                role="status"
                aria-live="polite"
              >
                <lucide-icon
                  name="RotateCw"
                  class="w-3.5 h-3.5 animate-spin text-accent"
                  aria-hidden="true"
                ></lucide-icon>
                Loading your grievances...
              </p>
            } @else if (grievancesError(); as grievancesError) {
              <div
                class="rounded-xl border border-danger/30 bg-danger/10 p-3 flex flex-wrap items-center justify-between gap-3"
                role="alert"
              >
                <span class="text-xs text-danger">{{ grievancesError }}</span>
                <ui-button
                  variant="secondary"
                  size="sm"
                  (click)="loadGrievances()"
                >
                  Retry
                </ui-button>
              </div>
            } @else if (grievances().length === 0) {
              <ui-empty-state
                size="sm"
                icon="file-text"
                title="No grievances raised yet"
                message="Submitted grievances and official responses will be tracked here with their promised response date."
              />
            } @else {
              <div class="space-y-3">
                @for (g of grievances(); track g.id) {
                  <article
                    class="rounded-xl border border-border bg-surface-alt p-4 space-y-2.5 text-xs"
                  >
                    <div
                      class="flex flex-wrap items-center justify-between gap-2"
                    >
                      <span class="font-mono text-2xs text-text-muted">
                        Ref: {{ g.id }}
                      </span>
                      <ui-badge [tone]="g.answer ? 'accent' : 'warning'">
                        {{ g.answer ? 'Answered' : 'Pending response' }}
                      </ui-badge>
                    </div>
                    <p class="text-sm text-white whitespace-pre-wrap">
                      {{ g.text }}
                    </p>
                    <div
                      class="flex flex-wrap gap-x-4 gap-y-1 text-2xs text-text-muted"
                    >
                      <span>Received: {{ formatDate(g.receivedAt) }}</span>
                      <span>Respond by: {{ formatDate(g.respondBy) }}</span>
                      <span>Contact: {{ g.contact }}</span>
                    </div>

                    @if (g.answer) {
                      <div
                        class="mt-2 rounded-lg border border-accent/30 bg-accent/5 p-3 space-y-1"
                      >
                        <div
                          class="flex flex-wrap items-center justify-between gap-2 text-2xs text-accent font-semibold"
                        >
                          <span>Official Response</span>
                          <span class="font-mono">
                            {{ formatDate(g.answer.answeredAt) }}
                          </span>
                        </div>
                        <p class="text-xs text-white whitespace-pre-wrap">
                          {{ g.answer.text }}
                        </p>
                      </div>
                    }
                  </article>
                }
              </div>
            }
          </div>
        </div>
      </app-expansion-panel>
    </div>
  `,
})
export class PrivacyRightsPanelComponent implements OnInit {
  private readonly privacyService = inject(PrivacySettingsService);
  private readonly authService = inject(AuthService);
  private readonly notificationService = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  @Input() timeZone = DEFAULT_BUSINESS_TIME_ZONE;

  readonly privacyNotice = signal<PrivacyNotice | null>(null);
  privacyNoticeUrl = this.authService.getPrivacyNoticeUrl();
  readonly noticeLoading = signal(false);
  readonly noticeError = signal<string | null>(null);

  readonly breachNotices = signal<UserBreachNotice[]>([]);
  readonly breachesLoading = signal(false);
  readonly breachesError = signal<string | null>(null);

  readonly grievances = signal<GrievanceReceipt[]>([]);
  readonly grievancesLoading = signal(false);
  readonly grievancesError = signal<string | null>(null);

  readonly grievanceText = signal('');
  grievanceValidationError: string | null = null;
  readonly grievanceSubmitError = signal<string | null>(null);
  readonly isSubmittingGrievance = signal(false);

  get isDemo(): boolean {
    return this.authService.isDemo();
  }

  ngOnInit(): void {
    this.loadNotice();
    if (!this.isDemo) {
      this.loadBreachNotices();
      this.loadGrievances();
    }
  }

  loadNotice(): void {
    this.noticeLoading.set(true);
    this.noticeError.set(null);
    this.authService
      .getPrivacyNotice()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (notice) => {
          this.privacyNotice.set(notice);
          this.noticeLoading.set(false);
        },
        error: (err) => {
          this.noticeError.set(
            extractErrorMessage(err, 'Could not load privacy notice.'),
          );
          this.noticeLoading.set(false);
        },
      });
  }

  loadBreachNotices(): void {
    if (this.isDemo) {
      return;
    }
    this.breachesLoading.set(true);
    this.breachesError.set(null);
    this.privacyService
      .getBreachNotices()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (notices) => {
          this.breachNotices.set(notices ?? []);
          this.breachesLoading.set(false);
        },
        error: (err) => {
          this.breachesError.set(
            extractErrorMessage(err, 'Could not load breach notices.'),
          );
          this.breachesLoading.set(false);
        },
      });
  }

  loadGrievances(): void {
    if (this.isDemo) {
      return;
    }
    this.grievancesLoading.set(true);
    this.grievancesError.set(null);
    this.privacyService
      .getGrievances()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (list) => {
          this.grievances.set(list ?? []);
          this.grievancesLoading.set(false);
        },
        error: (err) => {
          this.grievancesError.set(
            extractErrorMessage(err, 'Could not load your grievances.'),
          );
          this.grievancesLoading.set(false);
        },
      });
  }

  submitGrievance(): void {
    if (this.isDemo || this.isSubmittingGrievance()) {
      return;
    }
    this.grievanceValidationError = null;
    this.grievanceSubmitError.set(null);

    const trimmed = this.grievanceText().trim();
    if (!trimmed) {
      this.grievanceValidationError =
        'Please enter your grievance details before submitting.';
      return;
    }

    this.isSubmittingGrievance.set(true);
    this.privacyService
      .raiseGrievance({ text: trimmed })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (receipt) => {
          this.grievances.set([receipt, ...this.grievances()]);
          this.grievanceText.set('');
          this.isSubmittingGrievance.set(false);
          this.notificationService.addNotification(
            'Grievance submitted',
            `Reference ${receipt.id} recorded.`,
            'success',
            '/settings',
          );
        },
        error: (err) => {
          this.grievanceSubmitError.set(
            extractErrorMessage(
              err,
              'Could not submit your grievance. Please try again.',
            ),
          );
          this.isSubmittingGrievance.set(false);
        },
      });
  }

  formatDate(utcIso: string | null | undefined): string {
    return formatUtcInZone(utcIso, this.timeZone);
  }
}
