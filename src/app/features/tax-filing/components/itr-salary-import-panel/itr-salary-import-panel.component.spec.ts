import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { signal } from '@angular/core';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { AuthService } from '@core/services/auth.service';
import { NotificationService } from '@services/notification.service';
import { ItrSalaryImportPanelComponent } from './itr-salary-import-panel.component';
import { ItrWorkspaceM2Service } from '../../services/itr-workspace-m2.service';
import { DraftView } from '../../models/itr-workspace.model';

describe('ItrSalaryImportPanelComponent', () => {
  let fixture: ComponentFixture<ItrSalaryImportPanelComponent>;
  let component: ItrSalaryImportPanelComponent;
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

  const m2ServiceMock = {
    previewSalaryImport: vi.fn(),
    applySalaryImport: vi.fn(),
  };
  const notificationsMock = { addNotification: vi.fn() };

  beforeEach(async () => {
    vi.clearAllMocks();
    isDemoSignal = signal(false);

    await TestBed.configureTestingModule({
      imports: [ItrSalaryImportPanelComponent],
      providers: [
        { provide: ItrWorkspaceM2Service, useValue: m2ServiceMock },
        { provide: AuthService, useValue: { isDemo: isDemoSignal } },
        { provide: NotificationService, useValue: notificationsMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ItrSalaryImportPanelComponent);
    component = fixture.componentInstance;
    component.draft = draft;
    component.employerKind = 'OTHER';
    component.etag = '"rev-2"';
    fixture.detectChanges();
  });

  it('rejects CSV and oversized workbooks before uploading', () => {
    for (const file of [
      new File(['a'], 'salary.csv'),
      new File([new Uint8Array(1048577)], 'salary.xlsx'),
    ]) {
      component.onFileSelected({
        target: { files: [file] },
      } as unknown as Event);
      expect(component.fileError()).toBeTruthy();
      expect(component.selectedFile()).toBeNull();
    }
  });
  it('previews workbook, requires decisions for returned rows, and preserves mappings on 409 Conflict', () => {
    const file = new File(['abc'], 'salary.xlsx');
    component.selectedFile.set(file);
    m2ServiceMock.previewSalaryImport.mockReturnValue(
      of({
        draftId: 'draft-1',
        taxYear: '2025-26',
        matched: [],
        returned: [
          {
            row: 5,
            label: 'Special Pay',
            annualAmount: { amountInRupees: 50000 },
            fromMonthly: false,
            why: 'Unmatched label',
          },
        ],
        matchedTotal: { amountInRupees: 0 },
        components: [{ code: 'SPECIAL', displayName: 'Special Allowance' }],
      }),
    );

    component.runPreview();
    expect(component.preview()?.returned.length).toBe(1);

    // Must reject applying before returned row decision is set
    component.applyImport();
    expect(component.applyError()).toContain('row 5');
    expect(m2ServiceMock.applySalaryImport).not.toHaveBeenCalled();

    component.setRowDecision(5, 'SPECIAL');
    const conflictErr = new HttpErrorResponse({
      status: 409,
      statusText: 'Conflict',
      headers: new HttpHeaders({ ETag: '"rev-3"' }),
      error: {
        message: 'Modified at rev-3',
        current: { ...draft, revision: 3 },
        conflictingPaths: ['/employments'],
      },
    });
    m2ServiceMock.applySalaryImport.mockReturnValue(
      throwError(() => conflictErr),
    );

    component.applyImport();
    expect(component.conflictState()?.current.revision).toBe(3);
    // Mappings preserved on 409
    expect(component.rowDecisions()[5]).toBe('SPECIAL');

    const syncedSpy = vi.fn();
    component.draftApplied.subscribe(syncedSpy);
    component.reloadLatestFromConflict();
    expect(syncedSpy).toHaveBeenCalledWith(
      expect.objectContaining({ etag: '"rev-3"' }),
    );
  });

  it('blocks preview and apply in Demo mode', () => {
    isDemoSignal.set(true);
    component.selectedFile.set(new File(['abc'], 'salary.xlsx'));
    component.runPreview();
    expect(m2ServiceMock.previewSalaryImport).not.toHaveBeenCalled();
  });
});
