import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { AuthService } from '@core/services/auth.service';
import { AccountHolderService } from '@core/services/account-holder.service';
import { NotificationService } from '@services/notification.service';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';
import { PropertySalesPanelComponent } from './property-sales-panel.component';
import { PortfolioWorkflowsService } from '../../services/portfolio-workflows.service';

describe('PropertySalesPanelComponent', () => {
  let fixture: ComponentFixture<PropertySalesPanelComponent>;
  let component: PropertySalesPanelComponent;
  let isDemoSignal: ReturnType<typeof signal<boolean>>;

  const workflowsMock = {
    listPropertySales: vi.fn(),
    recordPropertySale: vi.fn(),
    removePropertySale: vi.fn(),
  };
  const holderServiceMock = { getAccountHolders: vi.fn() };
  const confirmDialogMock = { confirm: vi.fn() };
  const notificationsMock = { addNotification: vi.fn() };

  beforeEach(async () => {
    vi.clearAllMocks();
    isDemoSignal = signal(false);
    workflowsMock.listPropertySales.mockReturnValue(
      of({
        content: [
          {
            id: 'sale-1',
            propertyName: 'Plot A',
            acquiredOn: '2019-01-01',
            acquisitionMode: 'PURCHASE',
            costRupees: 1000000,
            acquisitionExpenses: {},
            transferredOn: '2025-05-01',
            considerationRupees: 2000000,
            transferExpenses: {},
            stampDutyValueRupees: 2000000,
            improvements: [],
            previousOwner: null,
            taxedOnReceiptRupees: null,
            propertyKind: 'OTHER_LAND_OR_BUILDING',
          },
        ],
        page: { size: 10, number: 0, totalElements: 1, totalPages: 1 },
      }),
    );
    holderServiceMock.getAccountHolders.mockReturnValue(of([]));

    await TestBed.configureTestingModule({
      imports: [PropertySalesPanelComponent],
      providers: [
        { provide: PortfolioWorkflowsService, useValue: workflowsMock },
        { provide: AccountHolderService, useValue: holderServiceMock },
        { provide: ConfirmDialogService, useValue: confirmDialogMock },
        { provide: AuthService, useValue: { isDemo: isDemoSignal } },
        { provide: NotificationService, useValue: notificationsMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(PropertySalesPanelComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('requires previousOwner details for GIFT/WILL/INHERITANCE and omits them for PURCHASE', () => {
    component.propertyName = 'Inherited Home';
    component.acquisitionMode = 'INHERITANCE';
    component.acquiredOn = '2020-01-01';
    component.transferredOn = '2025-05-01';
    component.considerationRupees = 5000000;
    component.stampDutyValueRupees = 5000000;

    component.recordSale();
    expect(component.formError()).toContain('Previous owner');
    expect(workflowsMock.recordPropertySale).not.toHaveBeenCalled();

    component.prevAcquiredOn = '2005-01-01';
    component.prevCostRupees = 1200000;
    workflowsMock.recordPropertySale.mockReturnValue(of('Recorded'));
    component.recordSale();

    expect(workflowsMock.recordPropertySale).toHaveBeenCalledWith(
      expect.objectContaining({
        costRupees: 0,
        previousOwner: expect.objectContaining({
          acquiredOn: '2005-01-01',
          costRupees: 1200000,
        }),
      }),
    );
  });

  it('requires Danger confirmation before deleting a property sale and blocks Demo writes', async () => {
    confirmDialogMock.confirm.mockResolvedValue(true);
    workflowsMock.removePropertySale.mockReturnValue(of('Removed'));

    await component.deleteSale(component.sales()[0]);
    expect(confirmDialogMock.confirm).toHaveBeenCalledWith(
      expect.objectContaining({ tone: 'danger' }),
    );
    expect(workflowsMock.removePropertySale).toHaveBeenCalledWith('sale-1');

    isDemoSignal.set(true);
    component.recordSale();
    expect(workflowsMock.recordPropertySale).not.toHaveBeenCalled();
  });

  it('surfaces load errors without silent mock fallback for authenticated users', () => {
    workflowsMock.listPropertySales.mockReturnValue(
      throwError(() => new Error('Sales API down')),
    );
    component.loadSales(0);
    expect(component.loadError()).toBe('Sales API down');
    expect(component.sales()).toEqual([]);
  });

  it('renders inside an expandable/collapsible app-expansion-panel', () => {
    const panel = (fixture.nativeElement as HTMLElement).querySelector(
      'app-expansion-panel',
    );
    expect(panel).toBeTruthy();
    expect(component.expanded).toBe(true);
  });
});
