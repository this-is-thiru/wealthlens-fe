import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { signal } from '@angular/core';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { AuthService } from '@core/services/auth.service';
import { NotificationService } from '@services/notification.service';
import { ItrWorkspacePanelComponent } from './itr-workspace-panel.component';
import { ItrWorkspaceM2Service } from '../../services/itr-workspace-m2.service';
import { ItrDiagnosticsService } from '../../services/itr-diagnostics.service';
import { ItrWorkspaceService } from '../../services/itr-workspace.service';
import { TaxpayerProfileResponse } from '../../models/tax-filing.model';
import { DraftView } from '../../models/itr-workspace.model';

describe('ItrWorkspacePanelComponent', () => {
  let fixture: ComponentFixture<ItrWorkspacePanelComponent>;
  let component: ItrWorkspacePanelComponent;
  let isDemoSignal: ReturnType<typeof signal<boolean>>;

  const profile: TaxpayerProfileResponse = {
    id: 'prof-1',
    name: 'Thiru',
    maskedPan: 'XXXXX1234F',
    kind: 'INDIVIDUAL',
    dateOfBirth: '1992-05-10',
    residentialStatus: 'RESIDENT',
    disability: null,
    dateOfDeath: null,
    accountHolderId: 'holder-1',
  };

  const draftRev3: DraftView = {
    id: 'draft-1',
    workspaceId: 'ws-1',
    label: 'Original FY 2025-26',
    status: 'DRAFT',
    revision: 3,
    regimeElection: 'NEW_TAX_REGIME',
    inputs: { salary: { basic: 100000 } },
    staleness: null,
  };

  const workspaceServiceMock = {
    getWorkspace: vi.fn(),
    listDrafts: vi.fn(),
    getDraft: vi.fn(),
    createDraft: vi.fn(),
    patchDraft: vi.fn(),
    updateDraftStatus: vi.fn(),
    setPrimaryDraft: vi.fn(),
    listRevisions: vi.fn(),
    getRevisionSnapshot: vi.fn(),
    listComputations: vi.fn(),
    computeDraft: vi.fn(),
    getCompleteness: vi.fn(),
    determineItrForm: vi.fn(),
    compareRegimes: vi.fn(),
  };

  const notificationsMock = {
    addNotification: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    isDemoSignal = signal(false);

    workspaceServiceMock.getWorkspace.mockReturnValue(
      of({
        id: 'ws-1',
        profileId: 'prof-1',
        taxYearStart: 2025,
        primaryDraftId: 'draft-1',
      }),
    );
    workspaceServiceMock.listDrafts.mockReturnValue(of([draftRev3]));
    workspaceServiceMock.getDraft.mockReturnValue(
      of({ draft: draftRev3, etag: '"rev-3"' }),
    );
    workspaceServiceMock.listRevisions.mockReturnValue(
      of({
        content: [
          {
            revisionNumber: 3,
            changedBy: 'thiru@example.com',
            reopened: false,
            importedFrom: null,
          },
        ],
        page: { size: 10, number: 0, totalElements: 1, totalPages: 1 },
      }),
    );
    workspaceServiceMock.listComputations.mockReturnValue(
      of({
        content: [],
        page: { size: 10, number: 0, totalElements: 0, totalPages: 1 },
      }),
    );

    await TestBed.configureTestingModule({
      imports: [ItrWorkspacePanelComponent],
      providers: [
        { provide: ItrWorkspaceM2Service, useValue: {} },
        {
          provide: ItrDiagnosticsService,
          useValue: { getDeclarations: () => of([]) },
        },
        { provide: ItrWorkspaceService, useValue: workspaceServiceMock },
        { provide: AuthService, useValue: { isDemo: isDemoSignal } },
        { provide: NotificationService, useValue: notificationsMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ItrWorkspacePanelComponent);
    component = fixture.componentInstance;
    component.profiles = [profile];
    component.ngOnChanges({
      profiles: {
        currentValue: [profile],
        previousValue: [],
        firstChange: true,
        isFirstChange: () => true,
      },
    });
    fixture.detectChanges();
  });

  it('treats an unstarted year as empty without requesting a missing workspace', () => {
    workspaceServiceMock.getWorkspace.mockClear();
    workspaceServiceMock.listDrafts.mockReturnValueOnce(of([]));
    component.onTaxYearChange(2026);
    expect(workspaceServiceMock.getWorkspace).not.toHaveBeenCalled();
    expect(component.selectedDraft()).toBeNull();
    expect(component.workspaceError()).toBeNull();
  });
  it('saves only changed input paths at the draft revision', () => {
    workspaceServiceMock.patchDraft.mockReturnValueOnce(
      of({ draft: { ...draftRev3, revision: 4 }, etag: '"rev-4"' }),
    );
    component.onInputsChange(
      JSON.stringify({
        ...draftRev3.inputs,
        filing: { dueDate: '2026-08-01' },
      }),
    );
    component.saveDraftInputs();
    expect(workspaceServiceMock.patchDraft).toHaveBeenCalledWith(
      'draft-1',
      '"rev-3"',
      [{ op: 'add', path: '/filing', value: { dueDate: '2026-08-01' } }],
    );
  });
  it('requires the original filing date before a revision', () => {
    component.onInputsChange(
      JSON.stringify({
        filing: { revisedReturn: { furnishedOn: '2026-12-01' } },
      }),
    );
    component.saveDraftInputs();
    expect(component.editorValidationError()).toContain('first filing date');
    expect(workspaceServiceMock.patchDraft).not.toHaveBeenCalled();
  });
  it('loads workspace, drafts, selected draft with ETag, and revision history', () => {
    expect(component.workspace()?.id).toBe('ws-1');
    expect(component.selectedDraft()?.id).toBe('draft-1');
    expect(component.selectedDraftEtag()).toBe('"rev-3"');
    expect(component.revisions().length).toBe(1);
    expect(component.canEditSelectedDraft()).toBe(true);
  });

  it('preserves unsaved editor text on 409 Conflict and updates on Reload Latest', () => {
    const editedJson = '{"salary":{"basic":999999}}';
    component.onInputsChange(editedJson);

    const serverLatest: DraftView = {
      ...draftRev3,
      revision: 4,
      inputs: { salary: { basic: 200000 } },
    };
    const conflictErr = new HttpErrorResponse({
      status: 409,
      statusText: 'Conflict',
      headers: new HttpHeaders({ ETag: '"rev-4"' }),
      error: {
        message: 'Draft was modified at revision 4',
        current: serverLatest,
        conflictingPaths: ['/salary/basic'],
      },
    });
    workspaceServiceMock.patchDraft.mockReturnValue(
      throwError(() => conflictErr),
    );

    component.saveDraftInputs();

    expect(component.conflictState()?.current.revision).toBe(4);
    expect(component.conflictState()?.conflictingPaths).toEqual([
      '/salary/basic',
    ]);
    // Unsaved edits must NEVER be silently overwritten
    expect(component.draftInputsText()).toBe(editedJson);

    component.reloadLatestFromConflict();
    expect(component.conflictState()).toBeNull();
    expect(component.selectedDraft()?.revision).toBe(4);
    expect(component.selectedDraftEtag()).toBe('"rev-4"');
    expect(component.draftInputsText()).toContain('200000');
  });

  it('locks editing when draft status is ACTED_ON or ARCHIVED', () => {
    const actedOnDraft: DraftView = { ...draftRev3, status: 'ACTED_ON' };
    workspaceServiceMock.updateDraftStatus.mockReturnValue(
      of({ draft: actedOnDraft, etag: '"rev-3"' }),
    );
    component.transitionStatus('ACTED_ON');
    expect(component.canEditSelectedDraft()).toBe(false);
    expect(component.allowedTransitions()).toEqual(['ARCHIVED']);
  });

  it('blocks mutations in Demo mode without invoking patchDraft', () => {
    isDemoSignal.set(true);
    component.saveDraftInputs();
    expect(workspaceServiceMock.patchDraft).not.toHaveBeenCalled();
    expect(notificationsMock.addNotification).toHaveBeenCalledWith(
      'Demo mode',
      expect.any(String),
      'info',
    );
  });

  it('guides a selected draft through optional imports and return details', () => {
    expect(component.step()).toBe('drafts');
    component.advance();
    expect(component.step()).toBe('imports');
    component.advance();
    expect(component.step()).toBe('details');
    component.advance();
    expect(component.step()).toBe('details');
    component.onInputsChange(
      JSON.stringify({ filing: { dueDate: '2026-07-31' } }),
    );
    component.goTo('drafts');
    expect(component.step()).toBe('details');
    workspaceServiceMock.patchDraft.mockReturnValueOnce(
      of({
        draft: {
          ...draftRev3,
          revision: 4,
          inputs: { filing: { dueDate: '2026-07-31' } },
        },
        etag: '"rev-4"',
      }),
    );
    component.advance();
    expect(component.step()).toBe('completeness');
    expect(component.editorDirty()).toBe(false);
  });
  it('renders one stage at a time and carries the chosen regime through calculation and form review', () => {
    const root: HTMLElement = fixture.nativeElement;
    function click(label: string) {
      const button = Array.from(root.querySelectorAll('button')).find(
        (b) => b.textContent.trim() === label && !b.closest('[hidden]'),
      );
      expect(button?.disabled, label).toBe(false);
      button?.click();
      fixture.detectChanges();
    }
    workspaceServiceMock.getCompleteness.mockReturnValue(
      of({ revision: 3, top: [], others: [], notIncluded: [] }),
    );
    workspaceServiceMock.compareRegimes.mockReturnValue(
      of({
        chosen: 'FIRST_SCHEDULE_RATES',
        priced: [
          { regime: 'FIRST_SCHEDULE_RATES', bill: { amountInRupees: 1000 } },
        ],
      }),
    );
    workspaceServiceMock.computeDraft.mockReturnValue(
      of({
        revision: 3,
        tax: { regime: 'FIRST_SCHEDULE_RATES', bill: { amountInRupees: 1000 } },
        notIncluded: [],
      }),
    );
    workspaceServiceMock.determineItrForm.mockReturnValue(
      of({
        form: 'ITR-3',
        taxYear: '2025-26',
        verdicts: [],
        cells: [],
        furnishing: [],
      }),
    );
    component.onExternalDraftApplied({
      draft: {
        ...draftRev3,
        inputs: {
          filing: { dueDate: '2026-07-31', furnishedOn: '2026-07-20' },
        },
      },
      etag: '"rev-3"',
    });
    fixture.detectChanges();
    expect(root.querySelector('app-filing-details')).toBeNull();
    expect(workspaceServiceMock.listComputations).not.toHaveBeenCalled();
    click('Continue to Imports');
    click('Continue to return details');
    expect(root.querySelector('app-filing-details')).toBeTruthy();
    click('Continue to Review');
    expect(workspaceServiceMock.getCompleteness).toHaveBeenCalledWith(
      'draft-1',
    );
    click('Continue to Regimes');
    click('Compare Regimes');
    click('Use this regime');
    click('Continue to Calculate');
    expect(component.needsAction).toBe(true);
    click('Compute Tax');
    expect(workspaceServiceMock.computeDraft).toHaveBeenCalledWith('draft-1', {
      regime: 'FIRST_SCHEDULE_RATES',
    });
    click('Continue to ITR form');
    click('Determine ITR Form');
    expect(workspaceServiceMock.determineItrForm).toHaveBeenCalledWith(
      'draft-1',
      { regime: 'FIRST_SCHEDULE_RATES', returnKind: 'S139_1' },
    );
    click('Continue to Reports');
    expect(component.step()).toBe('history');
    click('Return to drafts');
    expect(component.step()).toBe('drafts');
  });
  it('keeps the editor open on a failed save and allows direct report access after discarding', () => {
    component.goTo('details');
    component.onInputsChange('{"filing":{"dueDate":"2026-08-01"}}');
    workspaceServiceMock.patchDraft.mockReturnValueOnce(
      throwError(() => new Error('Save failed')),
    );
    component.advance();
    expect(component.step()).toBe('details');
    expect(component.editorDirty()).toBe(true);
    component.resetInputsToSaved();
    component.jumpToComputationHistory();
    expect(component.step()).toBe('history');
  });
  it('syncs external draft updates', () => {
    component.onExternalDraftApplied({
      draft: { ...draftRev3, revision: 5 },
      etag: '"rev-5"',
    });
    expect(component.selectedDraft()?.revision).toBe(5);
    expect(component.selectedDraftEtag()).toBe('"rev-5"');
  });

  describe('holdingsChanged staleness banner (W-540d4)', () => {
    const changedDraft: DraftView = {
      ...draftRev3,
      holdingsChanged: {
        since: '2026-01-02T00:00:00Z',
        accountHolderId: 'holder-1',
        correctionIds: ['corr-1', 'corr-2'],
      },
    };

    it('is absent by default (no holdingsChanged on the draft)', () => {
      expect(component.selectedDraft()?.holdingsChanged).toBeFalsy();
    });

    it('dismissing hides the banner for that draft only, for this session', () => {
      component.onExternalDraftApplied({
        draft: changedDraft,
        etag: '"rev-3"',
      });
      expect(component.dismissedHoldingsChangedDraftId()).not.toBe(
        changedDraft.id,
      );

      component.dismissHoldingsChangedBanner(changedDraft.id);
      expect(component.dismissedHoldingsChangedDraftId()).toBe(changedDraft.id);
    });

    it('describes corrections and broker resets together', () => {
      expect(
        component.describeHoldingsChange({
          since: '2026-01-02T00:00:00Z',
          accountHolderId: 'holder-1',
          correctionIds: ['corr-1', 'corr-2'],
          resets: [{ brokerName: 'ZERODHA', at: '2026-01-03T00:00:00Z' }],
        }),
      ).toBe('2 holding corrections and 1 broker reset (ZERODHA)');
    });

    it('describes a reset-only change without claiming 0 corrections', () => {
      expect(
        component.describeHoldingsChange({
          since: '2026-01-02T00:00:00Z',
          accountHolderId: 'holder-1',
          correctionIds: [],
          resets: [
            { brokerName: 'ZERODHA', at: '2026-01-03T00:00:00Z' },
            { brokerName: 'ZERODHA', at: '2026-01-04T00:00:00Z' },
          ],
        }),
      ).toBe('2 broker resets (ZERODHA)');
    });

    it('renders and dismisses the rule-change staleness banner per draft', () => {
      component.onExternalDraftApplied({
        draft: {
          ...draftRev3,
          staleness: {
            since: '2026-02-01T00:00:00Z',
            receipt: 'rcpt-1',
            computedUnder: ['v1'],
            current: ['v2'],
            changedRules: ['RS-SLAB-NEW'],
            ruleDiffAvailable: true,
          },
        },
        etag: '"rev-3"',
      });
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent).toContain(
        'Tax rules changed since this draft was computed',
      );

      component.dismissStalenessBanner(draftRev3.id);
      expect(component.dismissedStalenessDraftId()).toBe(draftRev3.id);
    });

    it("recalculateForHoldingsChange() delegates to the embedded computation panel's runCompute()", () => {
      component.onExternalDraftApplied({
        draft: {
          ...changedDraft,
          inputs: { filing: { dueDate: '2026-07-31' } },
        },
        etag: '"rev-3"',
      });
      fixture.detectChanges();

      workspaceServiceMock.computeDraft.mockReturnValue(
        of({
          tax: {},
          draftId: changedDraft.id,
          revision: 4,
          capitalGainsIncluded: false,
          notIncluded: [],
        }),
      );

      expect(component.isRecalculatingForHoldingsChange).toBe(false);
      component.recalculateForHoldingsChange();

      expect(workspaceServiceMock.computeDraft).toHaveBeenCalledWith(
        changedDraft.id,
        { regime: 'NEW_TAX_REGIME' },
      );
    });
  });
});
