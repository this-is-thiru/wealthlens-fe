import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AccountHolderResponse,
  AccountHolderService,
} from '@core/services/account-holder.service';
import { AuthService } from '@core/services/auth.service';
import { NotificationService } from '@core/services/notification.service';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';
import {
  AccountHoldersPanelComponent,
  foldHolderName,
} from './account-holders-panel.component';

describe('AccountHoldersPanelComponent', () => {
  let component: AccountHoldersPanelComponent;
  let fixture: ComponentFixture<AccountHoldersPanelComponent>;

  const isDemoSignal = signal(false);

  let holderServiceMock: {
    getAccountHolders: ReturnType<typeof vi.fn>;
    registerAccountHolder: ReturnType<typeof vi.fn>;
    renameAccountHolder: ReturnType<typeof vi.fn>;
    mergeAccountHolder: ReturnType<typeof vi.fn>;
    moveOutsourcedFromOwn: ReturnType<typeof vi.fn>;
  };
  let confirmDialogMock: { confirm: ReturnType<typeof vi.fn> };
  let notificationMock: { addNotification: ReturnType<typeof vi.fn> };

  const initialHolders: AccountHolderResponse[] = [
    { id: 'h-spouse', name: 'Priya', own: false },
    { id: 'h-self', name: 'Self', own: true },
    { id: 'h-huf', name: 'Family HUF', own: false },
  ];

  function createComponent(): void {
    fixture = TestBed.createComponent(AccountHoldersPanelComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  beforeEach(async () => {
    isDemoSignal.set(false);
    holderServiceMock = {
      getAccountHolders: vi
        .fn()
        .mockReturnValue(of(initialHolders.map((h) => ({ ...h })))),
      registerAccountHolder: vi
        .fn()
        .mockReturnValue(of({ id: 'h-new', name: 'Parents', own: false })),
      renameAccountHolder: vi
        .fn()
        .mockImplementation((id: string, name: string) =>
          of({ id, name, own: id === 'h-self' }),
        ),
      mergeAccountHolder: vi
        .fn()
        .mockReturnValue(of({ id: 'h-self', name: 'Self', own: true })),
      moveOutsourcedFromOwn: vi
        .fn()
        .mockReturnValue(of({ lots: 2, transactions: 4, tradeOutcomes: 1 })),
    };
    confirmDialogMock = {
      confirm: vi.fn().mockResolvedValue(true),
    };
    notificationMock = {
      addNotification: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [AccountHoldersPanelComponent],
      providers: [
        { provide: AccountHolderService, useValue: holderServiceMock },
        { provide: AuthService, useValue: { isDemo: isDemoSignal } },
        { provide: ConfirmDialogService, useValue: confirmDialogMock },
        { provide: NotificationService, useValue: notificationMock },
      ],
    }).compileComponents();
  });

  it('folds names ignoring case and extra whitespace', () => {
    expect(foldHolderName('  Priya   Spouse ')).toBe('priya spouse');
  });

  it('loads holders on init and sorts own: true first then alphabetically', () => {
    createComponent();

    expect(holderServiceMock.getAccountHolders).toHaveBeenCalledTimes(1);
    expect(component.holders().map((h) => h.id)).toEqual([
      'h-self',
      'h-huf',
      'h-spouse',
    ]);
  });

  it('shows RFC 9457 error on load failure and recovers on Retry', () => {
    holderServiceMock.getAccountHolders
      .mockReturnValueOnce(
        throwError(() => ({ error: { detail: 'Service temporarily down' } })),
      )
      .mockReturnValueOnce(of(initialHolders));

    createComponent();
    expect(component.loadError()).toBe('Service temporarily down');

    component.loadHolders();
    expect(component.loadError()).toBeNull();
    expect(component.holders()).toHaveLength(3);
  });

  it('registers a new unique holder and blocks folded case/whitespace duplicates without HTTP call', () => {
    createComponent();

    component.newHolderName.set('  priya  ');
    component.registerHolder();
    expect(component.registerError()).toContain('already exists');
    expect(holderServiceMock.registerAccountHolder).not.toHaveBeenCalled();

    component.newHolderName.set('Parents');
    component.registerHolder();
    expect(holderServiceMock.registerAccountHolder).toHaveBeenCalledWith(
      'Parents',
    );
    expect(component.holders().some((h) => h.id === 'h-new')).toBe(true);
    expect(notificationMock.addNotification).toHaveBeenCalled();
  });

  it('allows renaming the primary (own: true) holder and rejects duplicate names', () => {
    createComponent();
    const ownHolder = component.holders()[0];
    expect(ownHolder.own).toBe(true);

    component.startRename(ownHolder);
    component.renameDraft.set('  PRIYA ');
    component.saveRename(ownHolder);
    expect(component.renameError()).toContain('already uses this name');
    expect(holderServiceMock.renameAccountHolder).not.toHaveBeenCalled();

    component.renameDraft.set('Thiru Primary');
    component.saveRename(ownHolder);
    expect(holderServiceMock.renameAccountHolder).toHaveBeenCalledWith(
      'h-self',
      'Thiru Primary',
    );
    expect(component.holders()[0].name).toBe('Thiru Primary');
    expect(component.renamingId()).toBeNull();
  });

  it('disallows merging own: true as source and excludes source from target options', () => {
    createComponent();
    const ownHolder = component.holders()[0];
    const spouseHolder = component.holders().find((h) => h.id === 'h-spouse')!;

    expect(component.canMerge(ownHolder)).toBe(false);
    expect(component.canMerge(spouseHolder)).toBe(true);

    const targets = component.getMergeTargets(spouseHolder.id);
    expect(targets.some((t) => t.id === spouseHolder.id)).toBe(false);
    expect(targets.some((t) => t.id === ownHolder.id)).toBe(true);
  });

  it('does NOT call merge API when Danger confirmation dialog is cancelled', async () => {
    confirmDialogMock.confirm.mockResolvedValueOnce(false);
    createComponent();
    const spouse = component.holders().find((h) => h.id === 'h-spouse')!;

    component.startMerge(spouse);
    await component.confirmAndMerge(spouse);

    expect(confirmDialogMock.confirm).toHaveBeenCalledWith(
      expect.objectContaining({
        tone: 'danger',
        message: expect.stringContaining('Priya'),
      }),
    );
    expect(holderServiceMock.mergeAccountHolder).not.toHaveBeenCalled();
    expect(component.holders()).toHaveLength(3);
  });

  it('executes merge and removes source holder after Danger confirmation', async () => {
    createComponent();
    const spouse = component.holders().find((h) => h.id === 'h-spouse')!;

    component.startMerge(spouse);
    await component.confirmAndMerge(spouse);

    expect(confirmDialogMock.confirm).toHaveBeenCalledWith(
      expect.objectContaining({
        tone: 'danger',
        message: expect.stringContaining('cannot be undone'),
      }),
    );
    expect(holderServiceMock.mergeAccountHolder).toHaveBeenCalledWith(
      'h-spouse',
      'h-self',
    );
    expect(component.holders().some((h) => h.id === 'h-spouse')).toBe(false);
    expect(component.mergingSourceId()).toBeNull();
  });

  it('preserves holder list and surfaces RFC 9457 broker-import conflict on merge failure', async () => {
    holderServiceMock.mergeAccountHolder.mockReturnValueOnce(
      throwError(() => ({
        error: {
          detail:
            'Both holders have an import start for [ZERODHA]; the merge would leave two starts for one holder',
        },
      })),
    );
    createComponent();
    const spouse = component.holders().find((h) => h.id === 'h-spouse')!;

    component.startMerge(spouse);
    await component.confirmAndMerge(spouse);

    expect(component.mergeError()).toContain('ZERODHA');
    expect(component.holders()).toHaveLength(3);
  });

  it('blocks register, rename, and merge in Demo mode with zero API calls', async () => {
    isDemoSignal.set(true);
    createComponent();
    const spouse = component.holders().find((h) => h.id === 'h-spouse')!;

    component.newHolderName.set('Parents');
    component.registerHolder();
    component.renameDraft.set('Updated');
    component.saveRename(spouse);
    component.mergeTargetId.set('h-self');
    await component.confirmAndMerge(spouse);

    expect(holderServiceMock.registerAccountHolder).not.toHaveBeenCalled();
    expect(holderServiceMock.renameAccountHolder).not.toHaveBeenCalled();
    expect(holderServiceMock.mergeAccountHolder).not.toHaveBeenCalled();
    expect(confirmDialogMock.confirm).not.toHaveBeenCalled();
  });

  it('cancels active inline rename or merge on Escape key', () => {
    createComponent();
    const spouse = component.holders().find((h) => h.id === 'h-spouse')!;

    component.startRename(spouse);
    expect(component.renamingId()).toBe('h-spouse');
    component.onEscapeKey();
    expect(component.renamingId()).toBeNull();

    component.startMerge(spouse);
    expect(component.mergingSourceId()).toBe('h-spouse');
    component.onEscapeKey();
    expect(component.mergingSourceId()).toBeNull();
  });

  it('requires Danger confirmation to move outsourced trades and displays impact summary', async () => {
    createComponent();
    const spouse = component.holders().find((h) => h.id === 'h-spouse')!;

    await component.moveOutsourcedTo(spouse);

    expect(confirmDialogMock.confirm).toHaveBeenCalledWith(
      expect.objectContaining({ tone: 'danger' }),
    );
    expect(holderServiceMock.moveOutsourcedFromOwn).toHaveBeenCalledWith(
      'h-spouse',
    );
    expect(component.outsourcedMoveSummary()).toContain('2 lots');
  });
});
