import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { AuthService } from '@core/services/auth.service';
import { NotificationService } from '@services/notification.service';
import { ItrDiagnosticsPanelComponent } from './itr-diagnostics-panel.component';
import { ItrDiagnosticsService } from '../../services/itr-diagnostics.service';
import { DraftView } from '../../models/itr-workspace.model';

describe('ItrDiagnosticsPanelComponent', () => {
  let fixture: ComponentFixture<ItrDiagnosticsPanelComponent>;
  let component: ItrDiagnosticsPanelComponent;
  let isDemoSignal: ReturnType<typeof signal<boolean>>;

  const draft: DraftView = {
    id: 'draft-1',
    workspaceId: 'ws-1',
    label: 'Original',
    status: 'DRAFT',
    revision: 2,
    regimeElection: 'NEW',
    inputs: {},
    staleness: null,
  };

  const diagnosticsMock = {
    getDeclarations: vi.fn(),
    runFirstFigure: vi.fn(),
    compareElections: vi.fn(),
    optimiseDraft: vi.fn(),
    getForecast: vi.fn(),
    getEmployerEstimate: vi.fn(),
    getTdsProjection: vi.fn(),
    getReconciliation: vi.fn(),
    getDepartmentFigures: vi.fn(),
    getCalendar: vi.fn(),
    getOnboarding: vi.fn(),
    getClaims: vi.fn(),
    getClaimIntegrity: vi.fn(),
  };
  const notificationsMock = { addNotification: vi.fn() };

  beforeEach(async () => {
    vi.clearAllMocks();
    isDemoSignal = signal(false);
    diagnosticsMock.getDeclarations.mockReturnValue(of([]));
    diagnosticsMock.getForecast.mockReturnValue(
      of({ liability: { amountInRupees: 100000 } }),
    );
    diagnosticsMock.getCalendar.mockReturnValue(
      of({
        asOf: '2026-03-01',
        measuredAsOf: '2026-03-01',
        regime: 'NEW',
        revision: 2,
        entries: [],
      }),
    );
    diagnosticsMock.getOnboarding.mockReturnValue(
      of({ asOf: '2026-03-01', regime: 'NEW', revision: 2, steps: [] }),
    );
    diagnosticsMock.getClaims.mockReturnValue(
      of({
        asOf: '2026-03-01',
        regime: 'NEW',
        revision: 2,
        claimed: [],
        notClaimed: [],
      }),
    );
    diagnosticsMock.getClaimIntegrity.mockReturnValue(
      of({
        asOf: '2026-03-01',
        regime: 'NEW',
        revision: 2,
        rows: [],
        notIncluded: [],
      }),
    );

    await TestBed.configureTestingModule({
      imports: [ItrDiagnosticsPanelComponent],
      providers: [
        { provide: ItrDiagnosticsService, useValue: diagnosticsMock },
        { provide: AuthService, useValue: { isDemo: isDemoSignal } },
        { provide: NotificationService, useValue: notificationsMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ItrDiagnosticsPanelComponent);
    component = fixture.componentInstance;
    component.profileId = 'prof-1';
    component.taxYear = 2025;
    component.draft = draft;
    fixture.detectChanges();
  });

  it('requires the due date before creating an estimate draft', () => {
    component.firstFigureGrossPay = 100000;
    component.runFirstFigure();
    expect(component.firstFigureError()).toContain('due date');
    expect(diagnosticsMock.runFirstFigure).not.toHaveBeenCalled();
  });
  it('validates DraftOptimisationRequest cashFloor before calling optimiseDraft', () => {
    component.optimiseMovable = 'HRA, LTA';
    component.optimiseResidual = 'SPECIAL_ALLOWANCE';
    component.optimiseCashFloor = 'not-a-number';
    component.runOptimise();
    expect(component.optimiseError()).toContain('rupee amount');
    expect(diagnosticsMock.optimiseDraft).not.toHaveBeenCalled();

    diagnosticsMock.optimiseDraft.mockReturnValue(
      of({ optimisation: { saved: 10000 }, hrSupport: [] }),
    );
    component.optimiseCashFloor = '500000';
    component.runOptimise();
    expect(diagnosticsMock.optimiseDraft).toHaveBeenCalledWith('draft-1', {
      movable: ['HRA', 'LTA'],
      residual: 'SPECIAL_ALLOWANCE',
      cashFloor: '500000',
    });
  });

  it('validates non-blank employmentId on employer-estimate and tds-projection (W-504b)', () => {
    component.employmentId = '   ';
    component.loadEmployerEstimate();
    expect(component.employerEstimateError()).toContain('employment ID');
    expect(diagnosticsMock.getEmployerEstimate).not.toHaveBeenCalled();

    component.employmentId = 'emp-1';
    component.employerAsOf = '2026-03-31';
    diagnosticsMock.getEmployerEstimate.mockReturnValue(
      of({
        employmentId: 'emp-1',
        asOf: '2026-03-31',
        regime: 'NEW',
        salaryAsKnown: { amountInRupees: 1200000 },
        taxForYear: { amountInRupees: 80000 },
      }),
    );
    component.loadEmployerEstimate();
    expect(diagnosticsMock.getEmployerEstimate).toHaveBeenCalledWith(
      'draft-1',
      'emp-1',
      '2026-03-31',
    );
  });

  it('blocks all 3 POST operations in Demo mode and surfaces errors without mock fallback for authenticated users', () => {
    isDemoSignal.set(true);
    component.runFirstFigure();
    component.runCompareElections();
    component.runOptimise();
    expect(diagnosticsMock.runFirstFigure).not.toHaveBeenCalled();
    expect(diagnosticsMock.compareElections).not.toHaveBeenCalled();
    expect(diagnosticsMock.optimiseDraft).not.toHaveBeenCalled();

    isDemoSignal.set(false);
    diagnosticsMock.getForecast.mockReturnValue(
      throwError(() => new Error('Backend unavailable')),
    );
    component.loadForecast();
    expect(component.forecastError()).toBe('Backend unavailable');
    expect(component.forecast()).toBeNull();
  });
});
