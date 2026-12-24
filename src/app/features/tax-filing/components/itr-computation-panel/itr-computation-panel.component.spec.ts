import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { of, Subject } from 'rxjs';
import { vi } from 'vitest';
import { AuthService } from '@core/services/auth.service';
import { NotificationService } from '@services/notification.service';
import { ItrComputationPanelComponent } from './itr-computation-panel.component';
import { ItrWorkspaceService } from '../../services/itr-workspace.service';

describe('ItrComputationPanelComponent', () => {
  let fixture: ComponentFixture<ItrComputationPanelComponent>;
  let component: ItrComputationPanelComponent;
  let isDemoSignal: ReturnType<typeof signal<boolean>>;

  const workspaceServiceMock = {
    computeDraft: vi.fn(),
    compareRegimes: vi.fn(),
    determineItrForm: vi.fn(),
    getCompleteness: vi.fn(),
    getDocumentChecklist: vi.fn(),
    listComputations: vi.fn(),
    getComputationByReceipt: vi.fn(),
    downloadComputationReportPdf: vi.fn(),
  };

  const notificationsMock = {
    addNotification: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    isDemoSignal = signal(false);

    workspaceServiceMock.listComputations.mockReturnValue(
      of({
        content: [
          {
            receipt: 'RCPT-001',
            taxYear: '2025-26',
            draftLabel: 'Original',
            revision: 3,
            regime: 'NEW',
            computedAt: '2026-03-10T10:00:00Z',
          },
        ],
        page: { size: 10, number: 0, totalElements: 1, totalPages: 1 },
      }),
    );

    await TestBed.configureTestingModule({
      imports: [ItrComputationPanelComponent],
      providers: [
        { provide: ItrWorkspaceService, useValue: workspaceServiceMock },
        { provide: AuthService, useValue: { isDemo: isDemoSignal } },
        { provide: NotificationService, useValue: notificationsMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ItrComputationPanelComponent);
    component = fixture.componentInstance;
    component.profileId = 'prof-1';
    component.draftId = 'draft-1';
    component.draftLabel = 'Original';
    component.draftRevision = 3;
    component.ngOnChanges({
      profileId: {
        currentValue: 'prof-1',
        previousValue: '',
        firstChange: true,
        isFirstChange: () => true,
      },
    });
    fixture.detectChanges();
  });

  it('keeps the first regime and prevents unsupported revised forms', () => {
    component.taxYear = 2026;
    component.filing = {
      furnishedOn: '2027-07-20',
      revisedReturn: {
        furnishedOn: '2027-10-01',
        firstReturnRegime: { value: 'FIRST_SCHEDULE_RATES' },
      },
    };
    component.ngOnChanges({
      draftRevision: {
        previousValue: 3,
        currentValue: 4,
        firstChange: false,
        isFirstChange: () => false,
      },
    });
    workspaceServiceMock.determineItrForm.mockReturnValue(
      of({ form: 'ITR-3', cells: [], verdicts: [], furnishing: [] }),
    );
    component.runDetermineItrForm();
    expect(component.itrFormRegime()).toBe('FIRST_SCHEDULE_RATES');
    expect(component.itrReturnKind()).toBe('S263_5');
    expect(component.formSupported).toBe(false);
    expect(workspaceServiceMock.determineItrForm).not.toHaveBeenCalled();
  });
  it('renders actual credits, tax bill, refund and engine notices', () => {
    workspaceServiceMock.computeDraft.mockReturnValue(
      of({
        tax: {
          totalIncome: { amountInRupees: 99999 },
          bill: { amountInRupees: 4234 },
          credits: { amountInRupees: 5000 },
          finalAmount: { amountInRupees: -766 },
          notices: [
            {
              sequence: 1,
              severity: 'WARNING',
              message: 'Check due date',
              relatedRules: [],
            },
          ],
        },
        revision: 3,
        capitalGainsIncluded: true,
        notIncluded: [],
      }),
    );
    component.runCompute();
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent;
    for (const value of ['4,234', '5,000', 'Refund', '766', 'Check due date'])
      expect(text).toContain(value);
  });
  it('clears a stale response when a draft changes', () => {
    const pending = new Subject();
    workspaceServiceMock.computeDraft.mockReturnValue(pending);
    component.runCompute();
    component.ngOnChanges({
      draftRevision: {
        previousValue: 3,
        currentValue: 4,
        firstChange: false,
        isFirstChange: () => false,
      },
    });
    pending.next({ revision: 3 });
    expect(component.computation()).toBeNull();
    expect(component.computing()).toBe(false);
  });
  it('removes barred regimes after comparison', () => {
    workspaceServiceMock.compareRegimes.mockReturnValue(
      of({
        chosen: 'NEW_TAX_REGIME',
        priced: [{ regime: 'NEW_TAX_REGIME', bill: { amountInRupees: 4000 } }],
        standings: [
          {
            regime: 'FIRST_SCHEDULE_RATES',
            standing: 'BARRED',
            says: 'Not available',
          },
        ],
      }),
    );
    component.itrFormRegime.set('FIRST_SCHEDULE_RATES');
    component.runCompareRegimes();
    expect(component.regimeOptions().map((o) => o.value)).toEqual([
      'NEW_TAX_REGIME',
    ]);
    expect(component.itrFormRegime()).toBe('NEW_TAX_REGIME');
  });
  it('runs computeDraft and refreshes computation history', () => {
    workspaceServiceMock.computeDraft.mockReturnValue(
      of({
        tax: { totalTax: { amountInRupees: 85000 } },
        draftId: 'draft-1',
        revision: 3,
        capitalGainsIncluded: true,
        notIncluded: [],
      }),
    );

    component.runCompute();

    expect(workspaceServiceMock.computeDraft).toHaveBeenCalledWith('draft-1', {
      regime: 'NEW_TAX_REGIME',
    });
    expect(component.computation()?.capitalGainsIncluded).toBe(true);
    expect(component.history().length).toBe(1);
  });

  it('loads completeness and document checklist when switching sub-views', () => {
    workspaceServiceMock.getCompleteness.mockReturnValue(
      of({
        asOf: '2026-03-31',
        regime: 'NEW',
        revision: 3,
        top: [],
        others: [],
        topWorth: { amountInRupees: 0 },
        notIncluded: [],
      }),
    );
    workspaceServiceMock.getDocumentChecklist.mockReturnValue(
      of({
        asOf: '2026-03-31',
        regime: 'NEW',
        revision: 3,
        claims: [],
        notIncluded: [],
      }),
    );

    component.selectSubView('completeness');
    expect(workspaceServiceMock.getCompleteness).toHaveBeenCalledWith(
      'draft-1',
    );

    component.selectSubView('checklist');
    expect(workspaceServiceMock.getDocumentChecklist).toHaveBeenCalledWith(
      'draft-1',
    );
  });

  it('blocks compute, compareRegimes, determineItrForm, and PDF download in Demo mode', () => {
    isDemoSignal.set(true);
    component.runCompute();
    component.runCompareRegimes();
    component.runDetermineItrForm();
    component.downloadPdf('RCPT-001');

    expect(workspaceServiceMock.computeDraft).not.toHaveBeenCalled();
    expect(workspaceServiceMock.compareRegimes).not.toHaveBeenCalled();
    expect(workspaceServiceMock.determineItrForm).not.toHaveBeenCalled();
    expect(
      workspaceServiceMock.downloadComputationReportPdf,
    ).not.toHaveBeenCalled();
  });
});
