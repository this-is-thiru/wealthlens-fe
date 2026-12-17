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
            acquisitionExpenses: { STAMP_DUTY: 50000 },
            transferredOn: '2025-05-01',
            considerationRupees: 2000000,
            transferExpenses: { BROKERAGE: 20000 },
            stampDutyValueRupees: 2000000,
            agreement: null,
            improvements: [{ improvedOn: '2021-06-01', costRupees: 150000 }],
            valuation: null,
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

  it('triggers real <ui-button> DOM clicks for Record Sale, Refresh, Cancel, and Details', () => {
    const el = fixture.nativeElement as HTMLElement;
    const findButton = (text: string): HTMLButtonElement => {
      const btn = Array.from(el.querySelectorAll('ui-button button')).find(
        (b) => b.textContent?.includes(text),
      ) as HTMLButtonElement | undefined;
      expect(btn, `Expected button containing "${text}"`).toBeTruthy();
      return btn!;
    };

    // Real click on Refresh triggers listPropertySales again
    expect(workflowsMock.listPropertySales).toHaveBeenCalledTimes(1);
    findButton('Refresh').click();
    fixture.detectChanges();
    expect(workflowsMock.listPropertySales).toHaveBeenCalledTimes(2);

    // Real click on Record Sale opens the form
    expect(component.showForm()).toBe(false);
    findButton('Record Sale').click();
    fixture.detectChanges();
    expect(component.showForm()).toBe(true);

    // Real click on Cancel closes the form
    findButton('Cancel').click();
    fixture.detectChanges();
    expect(component.showForm()).toBe(false);

    // Real click on Details toggles row detail breakdown
    findButton('Details').click();
    fixture.detectChanges();
    expect(component.expandedSaleId()).toBe('sale-1');
  });

  it('rejects same-day sale date and enforces strict transferredOn > acquiredOn', () => {
    component.propertyName = 'Same Day Plot';
    component.acquisitionMode = 'PURCHASE';
    component.acquiredOn = '2025-05-01';
    component.transferredOn = '2025-05-01';
    component.costRupees = 1000000;
    component.considerationRupees = 1200000;
    component.stampDutyValueRupees = 1200000;

    component.recordSale();
    expect(component.fieldError('transferredOn')).toContain(
      'after the acquired date',
    );
    expect(workflowsMock.recordPropertySale).not.toHaveBeenCalled();
  });

  it('omits own acquisition expenses for received modes (including PARTITION) and sends previousOwner expenses & improvements', () => {
    component.propertyName = 'Partitioned Home';
    component.acquisitionMode = 'PARTITION';
    component.acquiredOn = '2020-01-01';
    component.transferredOn = '2025-05-01';
    component.considerationRupees = 5000000;
    component.stampDutyValueRupees = 5000000;
    // Simulate stale own acquisition expenses entered before switching mode
    component.acqStampDuty = 99999;

    component.recordSale();
    expect(component.formError()).toContain('Previous owner');
    expect(workflowsMock.recordPropertySale).not.toHaveBeenCalled();

    component.prevAcquiredOn = '2005-01-01';
    component.prevCostRupees = 1200000;
    component.prevAcqStampDuty = 60000;
    component.prevAcqLegalFee = 15000;
    component.prevImprovements = [
      { improvedOn: '2010-03-15', costRupees: 200000 },
    ];
    workflowsMock.recordPropertySale.mockReturnValue(of('Recorded'));
    component.recordSale();

    expect(workflowsMock.recordPropertySale).toHaveBeenCalledWith(
      expect.objectContaining({
        acquisitionMode: 'PARTITION',
        costRupees: 0,
        acquisitionExpenses: {},
        previousOwner: {
          acquiredOn: '2005-01-01',
          costRupees: 1200000,
          fairMarketValueRupees: null,
          acquisitionExpenses: { STAMP_DUTY: 60000, LEGAL_FEE: 15000 },
          improvements: [{ improvedOn: '2010-03-15', costRupees: 200000 }],
        },
      }),
    );
  });

  it('sends aligned improvements, valuation, agreement payments, and all 8 expense types on PURCHASE', () => {
    component.propertyName = 'Ancestral Villa';
    component.acquisitionMode = 'PURCHASE';
    component.acquiredOn = '1998-06-01';
    component.transferredOn = '2025-09-01';
    component.costRupees = 500000;
    component.considerationRupees = 9000000;
    component.stampDutyValueRupees = 9100000;
    component.acqStampDuty = 20000;
    component.acqRegistration = 5000;
    component.acqBrokerage = 10000;
    component.acqLegalFee = 3000;
    component.trfStampDuty = 1000;
    component.trfRegistration = 2000;
    component.trfBrokerage = 90000;
    component.trfLegalFee = 12000;
    component.improvements = [{ improvedOn: '2012-08-10', costRupees: 400000 }];
    component.includeValuation = true;
    component.valuationDate = '2001-04-01';
    component.valuationFmvRupees = 1200000;
    component.valuationSdvRupees = 1150000;
    component.includeAgreement = true;
    component.agreementDate = '2025-07-01';
    component.agreementSdvRupees = 8900000;
    component.agreementPayments = [
      { paidOn: '2025-07-01', rupees: 1000000, mode: 'RTGS' },
    ];

    workflowsMock.recordPropertySale.mockReturnValue(of('Recorded'));
    component.recordSale();

    expect(workflowsMock.recordPropertySale).toHaveBeenCalledWith(
      expect.objectContaining({
        acquisitionExpenses: {
          STAMP_DUTY: 20000,
          REGISTRATION: 5000,
          BROKERAGE: 10000,
          LEGAL_FEE: 3000,
        },
        transferExpenses: {
          STAMP_DUTY: 1000,
          REGISTRATION: 2000,
          BROKERAGE: 90000,
          LEGAL_FEE: 12000,
        },
        improvements: [{ improvedOn: '2012-08-10', costRupees: 400000 }],
        valuation: {
          valuedOn: '2001-04-01',
          fairMarketValueRupees: 1200000,
          stampDutyValueRupees: 1150000,
        },
        agreement: {
          agreedOn: '2025-07-01',
          stampDutyValueRupees: 8900000,
          payments: [{ paidOn: '2025-07-01', rupees: 1000000, mode: 'RTGS' }],
        },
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

  it('renders empty state help message when no sales are recorded', () => {
    workflowsMock.listPropertySales.mockReturnValue(
      of({
        content: [],
        page: { size: 10, number: 0, totalElements: 0, totalPages: 1 },
      }),
    );
    component.loadSales(0);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Record land or building sales here');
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
