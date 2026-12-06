import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { AuthService } from '@core/services/auth.service';
import { AccountHolderService } from '@core/services/account-holder.service';
import { NotificationService } from '@services/notification.service';
import { BrokerImportPanelComponent } from './broker-import-panel.component';
import { PortfolioWorkflowsService } from '../../services/portfolio-workflows.service';

describe('BrokerImportPanelComponent', () => {
  let fixture: ComponentFixture<BrokerImportPanelComponent>;
  let component: BrokerImportPanelComponent;
  let isDemoSignal: ReturnType<typeof signal<boolean>>;

  const workflowsMock = {
    importBrokerTradebook: vi.fn(),
    setBrokerImportStart: vi.fn(),
  };
  const holderServiceMock = {
    getAccountHolders: vi.fn(),
  };
  const notificationsMock = { addNotification: vi.fn() };

  beforeEach(async () => {
    vi.clearAllMocks();
    isDemoSignal = signal(false);
    holderServiceMock.getAccountHolders.mockReturnValue(
      of([{ id: 'h-1', name: 'Thiru', own: true }]),
    );

    await TestBed.configureTestingModule({
      imports: [BrokerImportPanelComponent],
      providers: [
        { provide: PortfolioWorkflowsService, useValue: workflowsMock },
        { provide: AccountHolderService, useValue: holderServiceMock },
        { provide: AuthService, useValue: { isDemo: isDemoSignal } },
        { provide: NotificationService, useValue: notificationsMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(BrokerImportPanelComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('validates file extension and imports broker tradebook with holder and Fyers exchange', () => {
    const badEvent = {
      target: { files: [new File(['x'], 'bad.pdf')] },
    } as unknown as Event;
    component.onFileSelected(badEvent);
    expect(component.fileError()).toContain('.csv');

    const goodFile = new File(['a,b'], 'fyers.csv');
    component.selectedFile.set(goodFile);
    component.importBroker = 'FYERS';
    component.importHolderId = 'h-1';
    component.importExchange = 'NSE';
    workflowsMock.importBrokerTradebook.mockReturnValue(of('Imported 5 rows'));

    const importedSpy = vi.fn();
    component.imported.subscribe(importedSpy);
    component.submitImport();

    expect(workflowsMock.importBrokerTradebook).toHaveBeenCalledWith(
      goodFile,
      'FYERS',
      'h-1',
      'NSE',
    );
    expect(component.importSuccess()).toBe('Imported 5 rows');
    expect(importedSpy).toHaveBeenCalled();
  });

  it('validates start date and blocks mutations in Demo mode', () => {
    component.startsOn = '';
    component.saveStartDate();
    expect(component.startError()).toContain('start date');
    expect(workflowsMock.setBrokerImportStart).not.toHaveBeenCalled();

    isDemoSignal.set(true);
    component.startsOn = '2025-04-01';
    component.saveStartDate();
    expect(workflowsMock.setBrokerImportStart).not.toHaveBeenCalled();
  });
});
