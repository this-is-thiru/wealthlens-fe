import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { HoldingLedgerComponent } from './holding-ledger.component';
import { PortfolioWorkflowsService } from '../../services/portfolio-workflows.service';

it('distinguishes missing amounts from transfers without cash and recorded zero', () => {
  const api = {
    getHoldingEntries: vi.fn().mockReturnValue(
      of({
        page: { number: 0, totalPages: 2 },
        content: [
          {
            kind: 'TRANSFER',
            id: '1',
            fromBroker: 'A',
            toBroker: 'B',
            cashRecord: 'NONE',
          },
          { kind: 'MOVEMENT', id: '2', cashRecord: 'NOT_RECORDED' },
          { kind: 'TRADE', id: '3', cashRecord: 'RECORDED', cashFlowRupees: 0 },
        ],
      }),
    ),
  };
  TestBed.configureTestingModule({
    providers: [{ provide: PortfolioWorkflowsService, useValue: api }],
  });
  const fixture = TestBed.createComponent(HoldingLedgerComponent);
  fixture.detectChanges();
  expect(api.getHoldingEntries).not.toHaveBeenCalled();
  fixture.componentInstance.load(0);
  fixture.detectChanges();
  const root: HTMLElement = fixture.nativeElement;
  expect(root.textContent).toContain('A → B');
  expect(root.textContent).toContain('No cash flow');
  expect(root.textContent).toContain('Not recorded');
  expect(root.textContent).toContain('₹0.00');
  root
    .querySelector<HTMLButtonElement>('button:last-child:not(:first-child)')
    ?.click();
  expect(api.getHoldingEntries).toHaveBeenLastCalledWith(1);
});

it('keeps linked transfers visible and retries missing entries without scanning the portfolio', () => {
  const api = {
    getHoldingEntry: vi
      .fn()
      .mockReturnValueOnce(
        of({
          kind: 'TRANSFER',
          id: 't',
          fromBroker: 'A',
          toBroker: 'B',
          cashRecord: 'NONE',
        }),
      )
      .mockReturnValueOnce(throwError(() => new Error('offline')))
      .mockImplementation((id: string) =>
        of({ id, kind: id === 't' ? 'TRANSFER' : 'TRADE' }),
      ),
  };
  TestBed.configureTestingModule({
    providers: [{ provide: PortfolioWorkflowsService, useValue: api }],
  });
  const fixture = TestBed.createComponent(HoldingLedgerComponent);
  fixture.componentRef.setInput('acquisitions', [
    { kind: 'TRANSFER', id: 't' },
    { kind: 'TRADE', id: 'buy' },
  ]);
  fixture.detectChanges();
  expect(fixture.nativeElement.textContent).toContain('A → B');
  expect(fixture.nativeElement.querySelector('[role=alert]')).toBeTruthy();
  fixture.nativeElement.querySelector('button').click();
  fixture.detectChanges();
  expect(fixture.nativeElement.querySelector('[role=alert]')).toBeNull();
  expect(fixture.nativeElement.textContent).toContain('TRADE');
});
