import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';
import { AdminInstrumentsService } from '../../services/admin-instruments.service';
import { AdminValuationsPanelComponent } from './admin-valuations-panel.component';

describe('AdminValuationsPanelComponent', () => {
  let component: AdminValuationsPanelComponent;
  const service = {
    registerValuations: vi.fn(),
  };
  const confirm = vi.fn();

  beforeEach(async () => {
    vi.clearAllMocks();
    service.registerValuations.mockReturnValue(
      of({ created: [], skipped: [] }),
    );
    confirm.mockResolvedValue(true);
    await TestBed.configureTestingModule({
      imports: [AdminValuationsPanelComponent],
      providers: [
        { provide: AdminInstrumentsService, useValue: service },
        { provide: ConfirmDialogService, useValue: { confirm } },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(AdminValuationsPanelComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('catches a repeated code and saves nothing if the warning is declined', async () => {
    const row = { ...component.valuationForm, stockCode: ' B1 ', value: 12 };
    component.valuationForm = { ...row };
    component.addValuation();
    component.valuationForm = { ...row, stockCode: 'B1' };
    component.addValuation();
    expect(component.valuations.formError()).toContain('already in the list');

    confirm.mockResolvedValueOnce(false);
    await component.saveValuations();
    expect(service.registerValuations).not.toHaveBeenCalled();

    await component.saveValuations();
    expect(service.registerValuations).toHaveBeenCalledTimes(1);
    expect(component.valuations.staged()).toEqual([]);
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
