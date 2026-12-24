import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { ItrDiagnosticsService } from '../../services/itr-diagnostics.service';
import { FilingDetailsComponent } from './filing-details.component';

describe('Filing details', () => {
  function setup() {
    const getDeclarations = vi.fn(() =>
      of([
        {
          code: 'ACCOUNTS_AUDIT_REQUIRED',
          question: 'Audit?',
          answerKind: 'YES_NO',
        },
        {
          code: 'AGRICULTURAL_INCOME',
          question: 'Amount?',
          answerKind: 'AMOUNT',
        },
      ]),
    );
    TestBed.configureTestingModule({
      providers: [
        { provide: ItrDiagnosticsService, useValue: { getDeclarations } },
      ],
    });
    const fixture = TestBed.createComponent(FilingDetailsComponent);
    const component = fixture.componentInstance;
    fixture.componentRef.setInput('year', 2026);
    fixture.componentRef.setInput(
      'inputs',
      JSON.stringify({
        entered: { employments: [{ id: 'employment-0' }] },
        filing: { dueDate: '2027-07-31' },
      }),
    );
    component.edited.subscribe((text) =>
      fixture.componentRef.setInput('inputs', text),
    );
    fixture.detectChanges();
    return { fixture, component, getDeclarations };
  }
  it('distinguishes an unanswered question from no and zero', () => {
    const { component, fixture, getDeclarations } = setup();
    component.loadQuestions();
    fixture.detectChanges();
    expect(getDeclarations).toHaveBeenCalledWith(2026);
    component.answer('ACCOUNTS_AUDIT_REQUIRED', 'no');
    component.answer('AGRICULTURAL_INCOME', 0);
    expect(component.filing().declarations).toEqual({
      ACCOUNTS_AUDIT_REQUIRED: { '@type': 'YesNo', yes: false },
      AGRICULTURAL_INCOME: { '@type': 'Amount', amount: { amountInRupees: 0 } },
    });
    component.answer('ACCOUNTS_AUDIT_REQUIRED', '');
    expect(
      component.filing().declarations?.['ACCOUNTS_AUDIT_REQUIRED'],
    ).toBeUndefined();
  });
  it('preserves existing entries when adding a signed annual broker result', () => {
    const { component, fixture } = setup();
    const broker = document.createElement('input');
    broker.value = 'ZERODHA';
    const profit = document.createElement('input');
    profit.type = 'number';
    profit.value = '-290000';
    const charges = document.createElement('textarea');
    charges.value = 'STT 6000';
    component.addResult(broker, profit, charges);
    fixture.detectChanges();
    expect(component.draft()?.entered).toEqual({
      employments: [{ id: 'employment-0' }],
      derivativeResults: [
        {
          broker: 'ZERODHA',
          resultBeforeCharges: { amountInRupees: -290000 },
          chargesByCode: { STT: { amountInRupees: 6000 } },
        },
      ],
    });
    expect(component.filing().dueDate).toBe('2027-07-31');
  });
  it('keeps first filing and election dates apart from a revision', () => {
    const { component } = setup();
    component.update({ furnishedOn: '2027-07-20' });
    component.revise('2028-01-10', 'NEW_TAX_REGIME');
    const year = document.createElement('input');
    year.type = 'number';
    year.value = '2024';
    const end = document.createElement('input');
    end.type = 'number';
    end.value = '2025';
    component.setElection(year, end);
    expect(component.election()).toEqual({
      chosenFor: { startYear: 2024 },
      withdrawnFor: { startYear: 2025 },
    });
    expect(component.filing()).toMatchObject({
      furnishedOn: '2027-07-20',
      revisedReturn: {
        furnishedOn: '2028-01-10',
        firstReturnRegime: { value: 'NEW_TAX_REGIME' },
      },
    });
  });
});
