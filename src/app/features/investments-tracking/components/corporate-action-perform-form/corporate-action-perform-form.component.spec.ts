import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { describe, beforeEach, it, expect, vi, type Mock } from 'vitest';
import { CorporateActionPerformFormComponent } from './corporate-action-perform-form.component';
import { CorporateActionService } from '../../services/corporate-action.service';
import { AuthService } from '@services/auth.service';
import type { CorporateActionPerformResult } from '@models/corporate-action.model';

describe('CorporateActionPerformFormComponent', () => {
  let fixture: ComponentFixture<CorporateActionPerformFormComponent>;
  let component: CorporateActionPerformFormComponent;
  let serviceMock: { performBatchCorporateActions: Mock };
  let authMock: { getUserEmail: Mock };

  beforeEach(async () => {
    serviceMock = { performBatchCorporateActions: vi.fn() };
    authMock = { getUserEmail: vi.fn().mockReturnValue('user@example.com') };

    await TestBed.configureTestingModule({
      imports: [CorporateActionPerformFormComponent],
      providers: [
        { provide: CorporateActionService, useValue: serviceMock },
        { provide: AuthService, useValue: authMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CorporateActionPerformFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('performs the batch action for all brokers using the current quarter/year/broker selection', () => {
    const result: CorporateActionPerformResult = { actions: [] };
    serviceMock.performBatchCorporateActions.mockReturnValue(of(result));

    component.performMonth = 'JANUARY';
    component.performYear = 2024;
    component.performBroker = 'ALL';
    component.performActions();

    expect(serviceMock.performBatchCorporateActions).toHaveBeenCalledWith(
      'user@example.com',
      { month: 'JANUARY', year: 2024, brokerName: undefined },
      true,
    );
    expect(component.performResult()).toEqual([]);
    expect(component.isPerforming()).toBe(false);
  });

  it('performs the batch action scoped to a single broker when one is selected', () => {
    serviceMock.performBatchCorporateActions.mockReturnValue(
      of({ actions: [] }),
    );

    component.performBroker = 'ZERODHA';
    component.performActions();

    expect(serviceMock.performBatchCorporateActions).toHaveBeenCalledWith(
      'user@example.com',
      expect.objectContaining({ brokerName: 'ZERODHA' }),
      false,
    );
  });

  it('types the success response as CorporateActionPerformResult and surfaces its actions', () => {
    const result: CorporateActionPerformResult = {
      actions: [
        {
          corporateActionId: 'ca1',
          type: 'DIVIDEND',
          stockCode: 'INFY',
          recordDate: '2024-01-01',
          brokerName: 'ZERODHA',
          outcome: 'PERFORMED',
          holdings: [],
        },
      ],
    };
    serviceMock.performBatchCorporateActions.mockReturnValue(of(result));

    component.performActions();

    expect(component.performResult()).toEqual(result.actions);
  });

  it('emits actionApplied so the parent refreshes blockers after a successful perform', () => {
    const emitSpy = vi.spyOn(component.actionApplied, 'emit');
    serviceMock.performBatchCorporateActions.mockReturnValue(
      of({ actions: [] }),
    );

    component.performActions();

    expect(emitSpy).toHaveBeenCalled();
  });

  it('shows a conflict-specific error message on a 409 response', () => {
    serviceMock.performBatchCorporateActions.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 409 })),
    );

    component.performActions();

    expect(component.performError()).toContain('same moment');
  });

  it('falls back to a generic error message on a legacy text error response', () => {
    serviceMock.performBatchCorporateActions.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 500 })),
    );

    component.performActions();

    expect(component.performError()).toContain('quarter, year and broker');
  });

  it('dismissResult()/dismissError() clear their respective state', () => {
    component.performResult.set([]);
    component.performError.set('oops');

    component.dismissResult();
    component.dismissError();

    expect(component.performResult()).toBeNull();
    expect(component.performError()).toBeNull();
  });
});
