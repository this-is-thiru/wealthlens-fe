import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { CommonModule } from '@angular/common';
import { of } from 'rxjs';
import { vi } from 'vitest';

import { TempCorporateTabsComponent } from './temp-corporate-tabs.component';
import { ExpansionPanelComponent } from '@shared/components/expansion-panel/expansion-panel.component';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { PendingTradeService } from '../../services/pending-trade.service';
import { AuthService } from '@services/auth.service';

describe('TempCorporateTabsComponent', () => {
  let component: TempCorporateTabsComponent;
  let fixture: ComponentFixture<TempCorporateTabsComponent>;
  let mockAuthService: {
    isSuperUserRole: ReturnType<typeof vi.fn>;
    getUserEmail: ReturnType<typeof vi.fn>;
  };
  let mockPendingTradeService: {
    getOpenPendingCount: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    mockAuthService = {
      isSuperUserRole: vi.fn().mockReturnValue(false),
      getUserEmail: vi.fn().mockReturnValue('user@example.com'),
    };
    mockPendingTradeService = {
      getOpenPendingCount: vi.fn().mockReturnValue(of(2)),
    };

    await TestBed.configureTestingModule({
      imports: [
        TempCorporateTabsComponent,
        CommonModule,
        LucideIconsModule,
        ExpansionPanelComponent,
      ],
      providers: [
        { provide: AuthService, useValue: mockAuthService },
        { provide: PendingTradeService, useValue: mockPendingTradeService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(TempCorporateTabsComponent);
    component = fixture.componentInstance;
    component.userEmail = 'user@example.com';
  });

  it('should create and default to the Pending Trades tab', () => {
    expect(component).toBeTruthy();
    expect(component.activeTab()).toBe('pending');
  });

  it('should include 4 user-facing task tabs for non-SUPER_USER', () => {
    component.ngOnInit();

    expect(component.tabs().map((t) => t.value)).toEqual([
      'pending',
      'list-actions',
      'amendments',
      'movements',
    ]);
    expect(mockPendingTradeService.getOpenPendingCount).not.toHaveBeenCalled();
    const received = vi.fn();
    component.pendingCountChange.subscribe(received);
    component.onPendingTradeCount(2);
    expect(received).toHaveBeenCalledWith(2);
    expect(component.tabs().find((t) => t.value === 'pending')?.badge).toBe(2);
  });

  it('should keep Add Action moved to Admin Portal even for SUPER_USER and emit dataChanged on resolution', () => {
    mockAuthService.isSuperUserRole.mockReturnValue(true);
    component.ngOnInit();
    expect(component.tabs().map((t) => t.value)).toEqual([
      'pending',
      'list-actions',
      'amendments',
      'movements',
    ]);

    vi.spyOn(component.dataChanged, 'emit');
    component.onTradeResolved();
    expect(component.dataChanged.emit).toHaveBeenCalled();
  });

  it('falls back to a count when leaving pending before the first page arrives', () => {
    component.ngOnInit();
    component.onTabChange('amendments');
    expect(mockPendingTradeService.getOpenPendingCount).toHaveBeenCalledWith(
      'user@example.com',
    );
    expect(component.pendingTradeCount).toBe(2);
  });
});
