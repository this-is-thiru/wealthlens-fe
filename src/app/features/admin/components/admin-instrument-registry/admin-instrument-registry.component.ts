import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import {
  Subscription,
  firstValueFrom,
  forkJoin,
  of,
  switchMap,
  timer,
} from 'rxjs';
import { extractErrorMessage } from '@core/utils/http-error.util';
import { ALLOWED_BROKERS, BrokerName } from '@models/asset-request.model';
import { AlertComponent } from '@shared/ui/alert/alert.component';
import { BadgeComponent } from '@shared/ui/badge/badge.component';
import { ButtonComponent } from '@shared/ui/button/button.component';
import { CardComponent } from '@shared/ui/card/card.component';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';
import { DatePickerComponent } from '@shared/ui/date-picker/date-picker.component';
import { EmptyStateComponent } from '@shared/ui/empty-state/empty-state.component';
import {
  SelectComponent,
  SelectOption,
} from '@shared/ui/select/select.component';
import {
  INSTRUMENT_ALIAS_LABELS,
  INSTRUMENT_KINDS,
  Instrument,
  InstrumentAlias,
  InstrumentAliasKind,
  InstrumentConfirmation,
  InstrumentIdentifier,
  InstrumentKind,
  InstrumentProposals,
  isValidDateRange,
  isValidIsinFormat,
  namesBroker,
  needsConfirmation,
  takesKind,
} from '../../models/admin-instruments.model';
import { AdminInstrumentsService } from '../../services/admin-instruments.service';

const ROWS_PER_PAGE = 25;
const SEARCH_DELAY_MS = 250;

interface IdentifierRow {
  kind: InstrumentAliasKind;
  brokerName: BrokerName;
  value: string;
  validFrom: string;
  validTo: string;
}

interface InstrumentForm {
  /** The instrument being edited; null for a new one. */
  onFile: Instrument | null;
  stockCode: string;
  name: string;
  kind: InstrumentKind | '';
  category: string;
  listed: YesNo;
  marketLinked: YesNo;
  maturesOn: string;
  /** The days of each ISIN on file. */
  isins: { alias: InstrumentAlias; validFrom: string; validTo: string }[];
  added: IdentifierRow[];
}

type YesNo = '' | 'yes' | 'no';

/** What each stock, fund or bond is: the list, the exchanges' lists as proposals, and one edit form. */
@Component({
  selector: 'app-admin-instrument-registry',
  standalone: true,
  imports: [
    FormsModule,
    AlertComponent,
    BadgeComponent,
    ButtonComponent,
    CardComponent,
    DatePickerComponent,
    EmptyStateComponent,
    SelectComponent,
  ],
  templateUrl: './admin-instrument-registry.component.html',
})
export class AdminInstrumentRegistryComponent implements OnInit {
  private readonly service = inject(AdminInstrumentsService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly destroyRef = inject(DestroyRef);

  readonly aliasLabels = INSTRUMENT_ALIAS_LABELS;
  readonly needsConfirmation = needsConfirmation;
  readonly takesKind = takesKind;
  readonly namesBroker = namesBroker;
  readonly brokerOptions: SelectOption<BrokerName>[] = ALLOWED_BROKERS.map(
    (broker) => ({ label: broker, value: broker }),
  );
  readonly identifierOptions: SelectOption<InstrumentAliasKind>[] = (
    Object.keys(INSTRUMENT_ALIAS_LABELS) as InstrumentAliasKind[]
  ).map((kind) => ({ label: INSTRUMENT_ALIAS_LABELS[kind], value: kind }));
  readonly yesNoOptions: SelectOption<YesNo>[] = [
    { label: 'Not stated', value: '' },
    { label: 'Yes', value: 'yes' },
    { label: 'No', value: 'no' },
  ];

  // --- The list ---
  /** The page shown, as the server filtered and sorted it. */
  readonly instruments = signal<Instrument[]>([]);
  readonly loading = signal(false);
  readonly loadError = signal<string | null>(null);
  readonly search = signal('');
  readonly unconfirmedOnly = signal(false);
  readonly page = signal(0);
  readonly totalPages = signal(0);
  /** Over the whole registry, whatever the search; null while unknown. */
  readonly counts = signal<{ onFile: number; unconfirmed: number } | null>(
    null,
  );
  readonly countsFailed = signal(false);
  private listRequest?: Subscription;
  private countsRequest?: Subscription;

  // --- The exchanges' lists ---
  readonly files = signal<File[]>([]);
  readonly reading = signal(false);
  readonly proposalError = signal<string | null>(null);
  readonly answer = signal<InstrumentProposals | null>(null);
  readonly ticked = signal<ReadonlySet<string>>(new Set());
  /** Every name on file by stock code, read once there are proposals to compare; null until then. */
  private readonly namesOnFile = signal<ReadonlyMap<
    string,
    string | null
  > | null>(null);
  readonly namesLoading = signal(false);
  readonly namesFailed = signal(false);
  private namesRequest?: Subscription;

  // --- Saving, from either place ---
  readonly saving = signal(false);
  readonly saved = signal<string | null>(null);

  // --- The edit form ---
  readonly form = signal<InstrumentForm | null>(null);
  readonly formError = signal<string | null>(null);
  readonly checkingCode = signal(false);

  ngOnInit(): void {
    this.load();
  }

  /** Reads the list from its first page, and all that is derived from the registry. */
  load(): void {
    this.readPage(0);
    this.readCounts();
    if (this.answer()?.proposals.length) this.readNamesOnFile();
  }

  onSearch(text: string): void {
    this.search.set(text);
    this.readPage(0, SEARCH_DELAY_MS);
  }

  onUnconfirmedOnly(only: boolean): void {
    this.unconfirmedOnly.set(only);
    this.readPage(0);
  }

  /** Shows one page of what matches, in place of any read still running. */
  readPage(page: number, delay = 0): void {
    this.listRequest?.unsubscribe();
    this.page.set(page);
    this.loading.set(true);
    this.loadError.set(null);
    this.listRequest = (delay ? timer(delay) : of(0))
      .pipe(
        switchMap(() =>
          this.service.getInstruments(
            page,
            ROWS_PER_PAGE,
            this.search().trim(),
            this.unconfirmedOnly(),
          ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: ({ content, page: { totalPages } }) => {
          // Confirming the last page's rows can leave that page past the end
          if (page > 0 && page >= totalPages) {
            this.readPage(Math.max(0, totalPages - 1));
            return;
          }
          this.instruments.set(content);
          this.totalPages.set(totalPages);
          this.loading.set(false);
        },
        error: (err: unknown) => {
          this.loadError.set(
            extractErrorMessage(err, 'Could not load the instruments.'),
          );
          this.loading.set(false);
        },
      });
  }

  private readCounts(): void {
    this.countsRequest?.unsubscribe();
    this.countsFailed.set(false);
    this.countsRequest = forkJoin({
      onFile: this.service.countInstruments(),
      unconfirmed: this.service.countInstruments(true),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (counts) => this.counts.set(counts),
        error: () => {
          this.counts.set(null);
          this.countsFailed.set(true);
        },
      });
  }

  kindLabel(kind: InstrumentKind | null): string {
    return kind ? INSTRUMENT_KINDS[kind].label : '—';
  }

  describe(identifier: InstrumentIdentifier): string {
    const broker = identifier.brokerName ? ` (${identifier.brokerName})` : '';
    const days =
      identifier.validFrom || identifier.validTo
        ? `, ${identifier.validFrom ?? 'open'} to ${identifier.validTo ?? 'open'}`
        : '';
    return `${INSTRUMENT_ALIAS_LABELS[identifier.kind]}${broker}: ${identifier.value}${days}`;
  }

  // ==================== The exchanges' lists ====================

  onFilesPicked(event: Event): void {
    this.files.set(Array.from((event.target as HTMLInputElement).files ?? []));
  }

  readLists(): void {
    if (this.reading() || this.files().length === 0) return;
    this.reading.set(true);
    this.proposalError.set(null);
    this.saved.set(null);
    this.answer.set(null);
    this.ticked.set(new Set());
    this.namesOnFile.set(null);
    this.service
      .proposeInstruments(this.files())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (answer) => {
          this.answer.set(answer);
          this.reading.set(false);
          if (answer.proposals.length) this.readNamesOnFile();
        },
        error: (err: unknown) => {
          this.proposalError.set(
            extractErrorMessage(err, 'Could not read the lists.'),
          );
          this.reading.set(false);
        },
      });
  }

  toggle(stockCode: string): void {
    this.ticked.update((codes) => {
      const next = new Set(codes);
      if (!next.delete(stockCode)) next.add(stockCode);
      return next;
    });
  }

  toggleAll(): void {
    const all = this.answer()?.proposals ?? [];
    this.ticked.update((codes) =>
      codes.size === all.length
        ? new Set()
        : new Set(all.map((proposal) => proposal.stockCode)),
    );
  }

  /** What is on file now, for a proposal to be read against. */
  nameOnFile(stockCode: string): string | null {
    return this.namesOnFile()?.get(stockCode) ?? null;
  }

  /** Reads the instruments the proposals are of, which can be on any page of the list. */
  readNamesOnFile(): void {
    this.namesRequest?.unsubscribe();
    this.namesLoading.set(true);
    this.namesFailed.set(false);
    this.namesRequest = this.service
      .getInstrumentsByCode(
        (this.answer()?.proposals ?? []).map((proposal) => proposal.stockCode),
      )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (rows) => {
          this.namesOnFile.set(
            new Map(rows.map((row) => [row.stockCode, row.name])),
          );
          this.namesLoading.set(false);
        },
        error: () => {
          this.namesOnFile.set(null);
          this.namesFailed.set(true);
          this.namesLoading.set(false);
        },
      });
  }

  confirmTicked(): Promise<void> {
    const chosen = (this.answer()?.proposals ?? []).filter((proposal) =>
      this.ticked().has(proposal.stockCode),
    );
    if (chosen.length === 0) return Promise.resolve();
    return this.confirm(
      chosen,
      `${chosen.length} instrument(s) will be confirmed as the lists have them.`,
      this.proposalError,
    );
  }

  // ==================== The edit form ====================

  openNew(): void {
    this.formError.set(null);
    this.form.set({
      onFile: null,
      stockCode: '',
      name: '',
      kind: '',
      category: '',
      listed: '',
      marketLinked: '',
      maturesOn: '',
      isins: [],
      added: [this.emptyIdentifier()],
    });
  }

  openEdit(row: Instrument): void {
    this.formError.set(null);
    this.form.set({
      onFile: row,
      stockCode: row.stockCode,
      name: row.name ?? '',
      kind: row.kind ?? '',
      category: row.category ?? '',
      listed: this.yesNo(row.bondFacts?.listed),
      marketLinked: this.yesNo(row.bondFacts?.marketLinked),
      maturesOn: row.maturesOn ?? '',
      isins: row.aliases
        .filter((alias) => alias.kind === 'ISIN')
        .map((alias) => ({
          alias,
          validFrom: alias.validFrom ?? '',
          validTo: alias.validTo ?? '',
        })),
      added: [],
    });
  }

  closeForm(): void {
    this.form.set(null);
    this.formError.set(null);
  }

  /** Only the kinds the instrument's trades can be; the server refuses the others. */
  kindOptionsFor(onFile: Instrument | null): SelectOption<InstrumentKind>[] {
    const assetType = onFile?.assetType;
    return (Object.keys(INSTRUMENT_KINDS) as InstrumentKind[])
      .filter(
        (kind) => !assetType || INSTRUMENT_KINDS[kind].assetType === assetType,
      )
      .map((kind) => ({ label: INSTRUMENT_KINDS[kind].label, value: kind }));
  }

  isFund(kind: InstrumentKind | ''): boolean {
    return kind === 'MUTUAL_FUND' || kind === 'EXCHANGE_TRADED_FUND';
  }

  addIdentifier(form: InstrumentForm): void {
    form.added.push(this.emptyIdentifier());
  }

  removeIdentifier(form: InstrumentForm, row: IdentifierRow): void {
    form.added = form.added.filter((other) => other !== row);
  }

  async saveForm(): Promise<void> {
    const form = this.form();
    if (!form || this.checkingCode()) return;
    const confirmation = this.confirmationOf(form);
    if (typeof confirmation === 'string') {
      this.formError.set(confirmation);
      return;
    }
    if (!form.onFile) {
      const refusal = await this.whyNotNew(confirmation.stockCode);
      if (this.form() !== form) return;
      if (refusal) {
        this.formError.set(refusal);
        return;
      }
    }
    const added = confirmation.identifiers.length
      ? ` Identifiers: ${confirmation.identifiers.map((i) => this.describe(i)).join('; ')}. A saved identifier cannot be removed from this app.`
      : '';
    return this.confirm(
      [confirmation],
      `${confirmation.stockCode} will be on file as ${confirmation.name}, ${this.kindLabel(confirmation.kind)}.${added}`,
      this.formError,
      () => this.closeForm(),
    );
  }

  /** Why a code cannot be added as new: saving one on file would replace its name and kind. */
  private async whyNotNew(stockCode: string): Promise<string | null> {
    this.checkingCode.set(true);
    try {
      const matches = await firstValueFrom(
        this.service.getInstrumentsByCode([stockCode]),
      );
      return matches.some((row) => row.stockCode === stockCode)
        ? `${stockCode} is already on file. Edit it from the list.`
        : null;
    } catch (err: unknown) {
      return extractErrorMessage(
        err,
        `Could not check whether ${stockCode} is already on file. Please try again.`,
      );
    } finally {
      this.checkingCode.set(false);
    }
  }

  /** What the form sends, or why it cannot be sent. */
  private confirmationOf(
    form: InstrumentForm,
  ): InstrumentConfirmation | string {
    const stockCode = form.onFile?.stockCode ?? form.stockCode.trim();
    const name = form.name.trim();
    if (!stockCode || !name || !form.kind) {
      return 'Enter the stock code, name and kind.';
    }
    const identifiers = this.identifiersOf(form);
    if (typeof identifiers === 'string') return identifiers;
    if (!form.onFile && !identifiers.some((i) => i.kind === 'ISIN')) {
      return 'A new instrument needs its ISIN.';
    }
    const isBond = form.kind === 'BOND';
    if (isBond && !form.listed !== !form.marketLinked) {
      return 'State both whether the bond is listed and whether it is market-linked, or neither.';
    }
    return {
      stockCode,
      name,
      kind: form.kind,
      category: (this.isFund(form.kind) && form.category.trim()) || null,
      identifiers,
      bondFacts:
        isBond && form.listed
          ? {
              listed: form.listed === 'yes',
              marketLinked: form.marketLinked === 'yes',
            }
          : null,
      maturesOn:
        ((isBond || form.kind === 'GOLD_BOND') && form.maturesOn) || null,
    };
  }

  /** The ISINs whose days changed and the new rows; what is on file and not sent stays. */
  private identifiersOf(form: InstrumentForm): InstrumentIdentifier[] | string {
    const identifiers: InstrumentIdentifier[] = [];
    for (const { alias, validFrom, validTo } of form.isins) {
      if (
        (validFrom || null) === alias.validFrom &&
        (validTo || null) === alias.validTo
      ) {
        continue;
      }
      if (!validFrom && !validTo) {
        return `${alias.value} needs at least one of its days: the server keeps the old ones when both are blank.`;
      }
      identifiers.push(
        this.identifier({ ...alias, validFrom, validTo, brokerName: null }),
      );
    }
    for (const row of form.added) {
      const value = row.value.trim();
      if (!value) return 'Enter each identifier, or take its row off.';
      if (row.kind === 'ISIN' && !isValidIsinFormat(value)) {
        return `${value} is not an ISIN: two capital letters, nine capital letters or digits, then a digit.`;
      }
      identifiers.push(
        this.identifier({
          ...row,
          value,
          brokerName: namesBroker(row.kind) ? row.brokerName : null,
        }),
      );
    }
    const wrongDays = identifiers.find(
      (i) => !isValidDateRange(i.validFrom, i.validTo),
    );
    return wrongDays
      ? `${wrongDays.value}: the first day cannot be after the last.`
      : identifiers;
  }

  /** Exactly the fields the server takes; it refuses any other. */
  private identifier(row: InstrumentIdentifier): InstrumentIdentifier {
    const isIsin = row.kind === 'ISIN';
    return {
      kind: row.kind,
      brokerName: row.brokerName,
      value: row.value,
      validFrom: (isIsin && row.validFrom) || null,
      validTo: (isIsin && row.validTo) || null,
    };
  }

  private async confirm(
    instruments: InstrumentConfirmation[],
    message: string,
    error: { set(value: string | null): void },
    onSaved?: () => void,
  ): Promise<void> {
    const agreed = await this.confirmDialog.confirm({
      title: 'Confirm what is on file?',
      message: `${message} Every account reads this.`,
      tone: 'accent',
      confirmLabel: 'Confirm',
      cancelLabel: 'Cancel',
    });
    if (!agreed || this.saving()) return;
    this.saving.set(true);
    this.saved.set(null);
    error.set(null);
    this.service
      .confirmInstruments(instruments)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (stored) => {
          this.saving.set(false);
          this.saved.set(`${stored.length} instrument(s) confirmed.`);
          this.takeIn(stored);
          onSaved?.();
        },
        error: (err: unknown) => {
          this.saving.set(false);
          error.set(
            extractErrorMessage(
              err,
              'Nothing was confirmed. Please try again.',
            ),
          );
        },
      });
  }

  /** Reads the list again, since its order and counts changed, and takes those instruments off the proposals. */
  private takeIn(stored: Instrument[]): void {
    const codes = new Set(stored.map((row) => row.stockCode));
    this.readPage(this.page());
    this.readCounts();
    this.answer.update(
      (answer) =>
        answer && {
          ...answer,
          proposals: answer.proposals.filter((p) => !codes.has(p.stockCode)),
        },
    );
    this.ticked.update(
      (ticked) => new Set([...ticked].filter((code) => !codes.has(code))),
    );
  }

  private emptyIdentifier(): IdentifierRow {
    return {
      kind: 'ISIN',
      brokerName: 'ZERODHA',
      value: '',
      validFrom: '',
      validTo: '',
    };
  }

  private yesNo(fact: boolean | undefined): YesNo {
    if (fact === undefined) return '';
    return fact ? 'yes' : 'no';
  }
}
