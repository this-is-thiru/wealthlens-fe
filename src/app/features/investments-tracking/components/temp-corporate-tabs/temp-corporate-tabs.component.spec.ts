import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { CommonModule } from '@angular/common';
import { of } from 'rxjs';

import { TempCorporateTabsComponent } from './temp-corporate-tabs.component';
import { TempTransactionsTableComponent } from '../temp-transactions-table/temp-transactions-table.component';
import { ExpansionPanelComponent } from '@shared/components/expansion-panel/expansion-panel.component';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { TransactionService } from '@services/transaction.service';
import { AuthService } from '@services/auth.service';

describe('TempCorporateTabsComponent', () => {
  let component: TempCorporateTabsComponent;
  let fixture: ComponentFixture<TempCorporateTabsComponent>;
  let mockAuthService: { isSuperUserRole: ReturnType<typeof vi.fn> };
  let mockTransactionService: {
    getTemporaryTransactions: ReturnType<typeof vi.fn>;
    getOpenHeldTradesCount: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    mockAuthService = { isSuperUserRole: vi.fn().mockReturnValue(false) };
    mockTransactionService = {
      getTemporaryTransactions: vi.fn().mockReturnValue(of([])),
      getOpenHeldTradesCount: vi.fn().mockReturnValue(of(2)),
    };

    await TestBed.configureTestingModule({
      imports: [
        TempCorporateTabsComponent,
        TempTransactionsTableComponent,
        CommonModule,
        LucideIconsModule,
        ExpansionPanelComponent,
      ],
      providers: [
        { provide: AuthService, useValue: mockAuthService },
        { provide: TransactionService, useValue: mockTransactionService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(TempCorporateTabsComponent);
    component = fixture.componentInstance;
    component.userEmail = 'user@example.com';
  });

  it('should create and default to temporary tab', () => {
    expect(component).toBeTruthy();
    expect(component.activeTab).toBe('temporary');
  });

  it('should include Held Trades tab with live badge and hide Add Action for non-SUPER_USER (Q1, Q2)', () => {
    component.ngOnInit();

    expect(component.tabs.map((t) => t.value)).toEqual([
      'temporary',
      'held-trades',
      'list-actions',
    ]);
    expect(component.tabs.find((t) => t.value === 'held-trades')?.badge).toBe(
      2,
    );

    component.onTabChange('add-action');
    expect(component.activeTab).toBe('temporary');
  });

  it('should show Add Action tab for SUPER_USER and emit dataChanged on resolution', () => {
    mockAuthService.isSuperUserRole.mockReturnValue(true);
    component.ngOnInit();
    expect(component.tabs.map((t) => t.value)).toContain('add-action');

    vi.spyOn(component.dataChanged, 'emit');
    component.onHeldTradeResolved();
    expect(component.dataChanged.emit).toHaveBeenCalled();
  });
});
