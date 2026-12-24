import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { PortfolioWorkflowsService } from '../../services/portfolio-workflows.service';
import { HoldingEntriesPanelComponent } from './holding-entries-panel.component';

describe('HoldingEntriesPanelComponent', () => {
  it('shows unknown cash as "Not recorded", never as zero, and pages on the server', async () => {
    const getHoldingEntries = vi.fn().mockReturnValue(
      of({
        content: [
          {
            kind: 'TRANSFER',
            id: '1',
            date: '2025-06-02',
            stockCode: 'INFY',
            stockName: null,
            fromBroker: 'ZERODHA',
            toBroker: 'UPSTOX',
            direction: null,
            quantity: 10,
            price: null,
            charges: null,
            cashRecord: 'NOT_RECORDED',
            cashFlowRupees: null,
          },
        ],
        page: { size: 25, number: 0, totalElements: 30, totalPages: 2 },
      }),
    );
    await TestBed.configureTestingModule({
      imports: [HoldingEntriesPanelComponent],
      providers: [
        {
          provide: PortfolioWorkflowsService,
          useValue: { getHoldingEntries },
        },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(HoldingEntriesPanelComponent);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Not recorded');
    expect(text).toContain('ZERODHA → UPSTOX');
    expect(text).not.toContain('₹0');
    fixture.componentInstance.load(1);
    expect(getHoldingEntries).toHaveBeenLastCalledWith(1, 25);
  });
});
