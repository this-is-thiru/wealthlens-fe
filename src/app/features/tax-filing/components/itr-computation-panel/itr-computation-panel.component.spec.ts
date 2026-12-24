import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { AuthService } from '@core/services/auth.service';
import { NotificationService } from '@services/notification.service';
import { ItrComputationPanelComponent } from './itr-computation-panel.component';
import { ComputedTaxSummary } from '../../models/itr-workspace.model';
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

  const tax: ComputedTaxSummary = {
    computationId: 'comp-1',
    receipt: 'RCPT-001',
    taxYear: '2025-26',
    regime: 'NEW_TAX_REGIME',
    totalIncome: { amountInRupees: 1200000 },
    bill: { amountInRupees: 85000 },
    credits: { amountInRupees: 100000 },
    finalAmount: { amountInRupees: -15000 },
    chapterEight: { amountInRupees: 0 },
    otherHeads: { amountInRupees: 0 },
    interestAndFees: [],
    interestOnRefund: [],
    notices: [],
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
    component.taxYear = 2025;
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

  it('runs computeDraft and refreshes computation history', () => {
    workspaceServiceMock.computeDraft.mockReturnValue(
      of({
        tax,
        draftId: 'draft-1',
        revision: 3,
        capitalGainsIncluded: true,
        notIncluded: [],
      }),
    );

    component.runCompute();

    expect(workspaceServiceMock.computeDraft).toHaveBeenCalledWith(
      'draft-1',
      {},
    );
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

  it('shows a refund from a negative final amount, with the real tax figures', () => {
    workspaceServiceMock.computeDraft.mockReturnValue(
      of({
        tax,
        draftId: 'draft-1',
        revision: 3,
        capitalGainsIncluded: true,
        notIncluded: [],
      }),
    );
    component.runCompute();
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Refund due');
    expect(text).toContain('15,000');
    expect(text).toContain('85,000');
  });

  it('asks for the ITR form with codes the backend knows', () => {
    workspaceServiceMock.determineItrForm.mockReturnValue(
      of({
        taxYear: '2025-26',
        regime: 'NEW_TAX_REGIME',
        returnKind: 'S139_1',
        furnishing: [],
        verdicts: [],
        cells: [],
      }),
    );
    component.runDetermineItrForm();
    expect(workspaceServiceMock.determineItrForm).toHaveBeenCalledWith(
      'draft-1',
      { regime: 'NEW_TAX_REGIME', returnKind: 'S139_1' },
    );
  });
});
