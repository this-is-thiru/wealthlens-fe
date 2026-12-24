import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AccountHolderService } from '@core/services/account-holder.service';
import { AuthService } from '@core/services/auth.service';
import { NotificationService } from '@services/notification.service';
import { PortfolioWorkflowsService } from '../../services/portfolio-workflows.service';
import { HoldingsOpeningPanelComponent } from './holdings-opening-panel.component';

describe('HoldingsOpeningPanelComponent broker reset', () => {
  it('deletes only after the exact holder name is typed', async () => {
    const reset = vi.fn().mockReturnValue(
      of({
        accountHolderId: 'h-own',
        brokerName: 'ZERODHA',
        recomputedFinancialYears: [],
      }),
    );
    await TestBed.configureTestingModule({
      imports: [HoldingsOpeningPanelComponent],
      providers: [
        {
          provide: PortfolioWorkflowsService,
          useValue: { resetBrokerData: reset },
        },
        {
          provide: AccountHolderService,
          useValue: {
            getAccountHolders: () =>
              of([{ id: 'h-own', name: 'Asha', own: true }]),
          },
        },
        {
          provide: AuthService,
          useValue: {
            isDemo: signal(false),
            getUserEmail: () => 'user@example.com',
          },
        },
        {
          provide: NotificationService,
          useValue: { addNotification: vi.fn() },
        },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(HoldingsOpeningPanelComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();
    const emitted = vi.fn();
    component.brokerDataReset.subscribe(emitted);

    component.openReset();
    component.resetName.set('asha');
    component.confirmReset();
    expect(reset).not.toHaveBeenCalled();

    component.resetName.set('Asha');
    component.confirmReset();
    expect(reset).toHaveBeenCalledWith('h-own', component.brokerName, 'Asha');
    expect(emitted).toHaveBeenCalledTimes(1);
    expect(component.resetTarget()).toBeNull();
  });
});
