import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, Subject } from 'rxjs';
import { vi } from 'vitest';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';
import { StagedCorporateActionService } from '../../services/staged-corporate-action.service';
import { StagedCorporateActionsPanelComponent } from './staged-corporate-actions-panel.component';

describe('StagedCorporateActionsPanelComponent', () => {
  let fixture: ComponentFixture<StagedCorporateActionsPanelComponent>;
  let component: StagedCorporateActionsPanelComponent;
  let mockService: {
    importCsv: ReturnType<typeof vi.fn>;
    list: ReturnType<typeof vi.fn>;
    promote: ReturnType<typeof vi.fn>;
    reject: ReturnType<typeof vi.fn>;
  };
  let mockConfirmDialog: { confirm: ReturnType<typeof vi.fn> };

  const sampleRow = {
    id: 'stg-1',
    sourceExchange: 'NSE',
    exchangeCode: 'INFY',
    stockCode: 'INFY',
    companyName: 'Infosys Ltd',
    rawPurpose: 'BONUS 1:1',
    exDate: '2025-06-01',
    recordDate: '2025-06-01',
    proposedType: 'BONUS' as const,
    proposedPayloadJson: JSON.stringify({
      stockCode: 'INFY',
      stockName: 'Infosys Ltd',
      type: 'BONUS',
      ratio: '1:1',
      exDate: '2025-06-01',
      recordDate: '2025-06-01',
    }),
    status: 'PENDING_REVIEW' as const,
  };

  beforeEach(async () => {
    mockService = {
      importCsv: vi.fn().mockReturnValue(
        of({
          staged: 2,
          skippedDuplicate: 1,
          skippedNotHeld: 4,
          skippedNonStructural: 3,
        }),
      ),
      list: vi.fn().mockReturnValue(
        of({
          content: [sampleRow],
          totalElements: 1,
          totalPages: 1,
          number: 0,
          size: 20,
        }),
      ),
      promote: vi
        .fn()
        .mockReturnValue(
          of({ ...sampleRow, status: 'PROMOTED', promotedActionId: 'ca-1' }),
        ),
      reject: vi
        .fn()
        .mockReturnValue(
          of({ ...sampleRow, status: 'REJECTED', reviewNote: 'Duplicate' }),
        ),
    };
    mockConfirmDialog = {
      confirm: vi.fn().mockResolvedValue(true),
    };

    await TestBed.configureTestingModule({
      imports: [StagedCorporateActionsPanelComponent],
      providers: [
        { provide: StagedCorporateActionService, useValue: mockService },
        { provide: ConfirmDialogService, useValue: mockConfirmDialog },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(StagedCorporateActionsPanelComponent, {
        set: { imports: [], schemas: [NO_ERRORS_SCHEMA] },
      })
      .compileComponents();

    fixture = TestBed.createComponent(StagedCorporateActionsPanelComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('loads PENDING_REVIEW staged queue on init', () => {
    expect(mockService.list).toHaveBeenCalledWith('PENDING_REVIEW', 0, 20);
    expect(component.rows().length).toBe(1);
  });

  it('imports CSV and stores the 4-metric receipt', () => {
    component.selectedExchange = 'NSE';
    component.heldOnly = true;
    component.selectedFile.set(
      new File(['a,b'], 'nse.csv', { type: 'text/csv' }),
    );

    component.importCsv();

    expect(mockService.importCsv).toHaveBeenCalled();
    expect(component.importResult()?.staged).toBe(2);
    expect(component.importResult()?.skippedNotHeld).toBe(4);
  });

  it('pre-populates promote fields from proposedPayloadJson and emits actionPromoted', () => {
    const emitSpy = vi.spyOn(component.actionPromoted, 'emit');
    component.openPromote(sampleRow);
    expect(component.promoteRatio).toBe('1:1');

    component.submitPromote();

    expect(mockService.promote).toHaveBeenCalledWith(
      'stg-1',
      expect.objectContaining({
        stockCode: 'INFY',
        type: 'BONUS',
        ratio: '1:1',
        recordDate: '2025-06-01',
      }),
    );
    expect(emitSpy).toHaveBeenCalled();
  });

  it('names a row by its exchange code and never promotes it while its stock is not on file', async () => {
    const row = {
      ...sampleRow,
      sourceExchange: 'BSE',
      exchangeCode: '500209',
      stockCode: null,
    };
    mockService.list.mockReturnValue(of({ content: [row], totalPages: 1 }));
    component.refresh();
    await fixture.whenStable();
    const text = (fixture.nativeElement as HTMLElement).textContent;
    expect(text).toContain('500209');
    expect(text).toContain('Infosys Ltd');
    expect(text).toContain('Not on file');
    expect(text).not.toContain('Review & Promote');

    component.openPromote(row);
    expect(component.reviewMode).toBeNull();
  });

  it('promotes the stock on file, not the code in the proposed payload', () => {
    component.openPromote({ ...sampleRow, stockCode: 'Infy Fund' });
    component.submitPromote();
    expect(mockService.promote).toHaveBeenCalledWith(
      'stg-1',
      expect.objectContaining({ stockCode: 'Infy Fund' }),
    );
  });

  it('requires a reviewNote and confirmation before rejecting', async () => {
    component.openReject(sampleRow);
    component.rejectNote = '   ';
    await component.submitReject();
    expect(mockService.reject).not.toHaveBeenCalled();

    component.rejectNote = 'Duplicate filing';
    await component.submitReject();
    expect(mockConfirmDialog.confirm).toHaveBeenCalled();
    expect(mockService.reject).toHaveBeenCalledWith('stg-1', {
      reviewNote: 'Duplicate filing',
    });
  });

  it('renders the staged queue as soon as the API responds, with no further interaction', async () => {
    const page$ = new Subject<unknown>();
    mockService.list.mockReturnValue(page$);
    const fresh = TestBed.createComponent(StagedCorporateActionsPanelComponent);
    fresh.detectChanges();
    expect((fresh.nativeElement as HTMLElement).textContent).not.toContain(
      'TATAPOWER',
    );

    page$.next({
      content: [{ ...sampleRow, id: 'stg-9', stockCode: 'TATAPOWER' }],
      totalElements: 1,
      totalPages: 1,
      number: 0,
      size: 20,
    });
    await fresh.whenStable();

    expect((fresh.nativeElement as HTMLElement).textContent).toContain(
      'TATAPOWER',
    );
  });
});
