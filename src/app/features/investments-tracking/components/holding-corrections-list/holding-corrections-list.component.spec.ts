import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { describe, beforeEach, it, expect, vi } from 'vitest';
import { HoldingCorrectionsListComponent } from './holding-corrections-list.component';
import { PendingTradeService } from '../../services/pending-trade.service';

describe('HoldingCorrectionsListComponent', () => {
  let fixture: ComponentFixture<HoldingCorrectionsListComponent>;
  let component: HoldingCorrectionsListComponent;
  let serviceMock: { getHoldingCorrections: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    serviceMock = {
      getHoldingCorrections: vi.fn().mockReturnValue(
        of({
          content: [],
          page: { number: 0, size: 20, totalElements: 0, totalPages: 0 },
        }),
      ),
    };

    await TestBed.configureTestingModule({
      imports: [HoldingCorrectionsListComponent],
      providers: [{ provide: PendingTradeService, useValue: serviceMock }],
    }).compileComponents();

    fixture = TestBed.createComponent(HoldingCorrectionsListComponent);
    component = fixture.componentInstance;
  });

  it('loads the first page of holding corrections on init', () => {
    fixture.detectChanges();
    expect(serviceMock.getHoldingCorrections).toHaveBeenCalledWith(0, 20);
    expect(component.corrections()).toEqual([]);
    expect(component.loadError()).toBeNull();
  });

  it('shows the corrections returned by the service', () => {
    serviceMock.getHoldingCorrections.mockReturnValue(
      of({
        content: [
          {
            id: 'c1',
            stockCode: 'INFY',
            brokerName: 'ZERODHA',
            accountHolderId: null,
            fromDate: '2024-01-01',
            quantityBefore: 10,
            quantityAfter: 12,
            realisedGainBefore: { '2024': 100 },
            realisedGainAfter: { '2024': 150 },
            createdAt: '2024-06-01T00:00:00Z',
          },
        ],
        page: { number: 0, size: 20, totalElements: 1, totalPages: 1 },
      }),
    );

    fixture.detectChanges();

    expect(component.corrections().length).toBe(1);
    expect(component.quantityDelta(component.corrections()[0])).toBe(2);
    expect(component.realisedGainDelta(component.corrections()[0])).toBe(50);
  });

  it('surfaces a load error without throwing', () => {
    serviceMock.getHoldingCorrections.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 500 })),
    );

    fixture.detectChanges();

    expect(component.loadError()).toContain('Holding corrections');
    expect(component.loading()).toBe(false);
  });

  it('refresh() reloads the current page', () => {
    fixture.detectChanges();
    serviceMock.getHoldingCorrections.mockClear();

    component.refresh();

    expect(serviceMock.getHoldingCorrections).toHaveBeenCalledWith(0, 20);
  });
});
