import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';
import { AdminInstrumentsService } from '../../services/admin-instruments.service';
import { AdminRegistersPanelComponent } from './admin-registers-panel.component';

describe('AdminRegistersPanelComponent', () => {
  let component: AdminRegistersPanelComponent;
  const page = of({
    content: [],
    page: { size: 10, number: 0, totalElements: 0, totalPages: 0 },
  });
  const service = {
    getMaturities: vi.fn(),
    getBusinessTrusts: vi.fn(),
    registerMaturities: vi.fn(),
    registerValuations: vi.fn(),
  };
  const confirm = vi.fn();

  beforeEach(async () => {
    vi.clearAllMocks();
    service.getMaturities.mockReturnValue(page);
    service.getBusinessTrusts.mockReturnValue(page);
    service.registerMaturities.mockReturnValue(
      of({ created: ['B1'], skipped: [] }),
    );
    service.registerValuations.mockReturnValue(
      of({ created: [], skipped: [] }),
    );
    confirm.mockResolvedValue(true);
    await TestBed.configureTestingModule({
      imports: [AdminRegistersPanelComponent],
      providers: [
        { provide: AdminInstrumentsService, useValue: service },
        { provide: ConfirmDialogService, useValue: { confirm } },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(AdminRegistersPanelComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('catches a repeated code and saves nothing if the warning is declined', async () => {
    component.maturityForm = { stockCode: ' B1 ', maturesOn: '2030-01-01' };
    component.addMaturity();
    component.maturityForm = { stockCode: 'B1', maturesOn: '2031-01-01' };
    component.addMaturity();
    expect(component.maturities.formError()).toContain('already in the list');

    confirm.mockResolvedValueOnce(false);
    await component.saveMaturities();
    expect(service.registerMaturities).not.toHaveBeenCalled();

    await component.saveMaturities();
    expect(service.registerMaturities).toHaveBeenCalledWith([
      { stockCode: 'B1', maturesOn: '2030-01-01' },
    ]);
    expect(component.maturities.staged()).toEqual([]);
  });

  it('leaves the value out for an instrument that was not listed', async () => {
    component.valuationForm = {
      ...component.valuationForm,
      stockCode: 'NEWCO',
      basis: 'NOT_LISTED',
      value: 12,
    };
    component.addValuation();
    await component.saveValuations();
    expect(service.registerValuations).toHaveBeenCalledWith([
      { stockCode: 'NEWCO', valuedOn: '2018-01-31', basis: 'NOT_LISTED' },
    ]);
  });
});
