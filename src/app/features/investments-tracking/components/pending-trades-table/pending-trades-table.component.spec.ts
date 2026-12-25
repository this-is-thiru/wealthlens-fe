import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError, Subject } from 'rxjs';
import { describe, beforeEach, it, expect, vi, type Mock } from 'vitest';
import { PendingTradesTableComponent } from './pending-trades-table.component';
import { PendingTradeService } from '../../services/pending-trade.service';
import { AuthService } from '@services/auth.service';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';
import type { PendingTradeResponse } from '@models/pending-trade.model';

function trade(
  overrides: Partial<PendingTradeResponse> = {},
): PendingTradeResponse {
  return {
    id: 't1',
    status: 'PENDING',
    reasonCode: 'RESEMBLES_RECORDED',
    reason: 'Resembles an already-recorded trade',
    resemblesId: null,
    groupId: null,
    source: 'BROKER_IMPORT',
    fileName: 'zerodha.csv',
    fileRow: 2,
    stockCode: 'INFY',
    stockName: 'Infosys',
    assetType: 'STOCK',
    brokerName: 'ZERODHA',
    accountHolderId: null,
    accountHolder: null,
    transactionType: 'BUY',
    transactionDate: '2024-06-01',
    quantity: 10,
    price: 1500,
    resolution: null,
    resolvedBy: null,
    resolvedAt: null,
    resolutionNote: null,
    ...overrides,
  };
}

describe('PendingTradesTableComponent', () => {
  let fixture: ComponentFixture<PendingTradesTableComponent>;
  let component: PendingTradesTableComponent;
  let serviceMock: {
    list: Mock;
    resolve: Mock;
    resolveGroup: Mock;
    release: Mock;
  };
  let authMock: { getUserEmail: Mock };
  let confirmDialogMock: { confirm: Mock };

  beforeEach(async () => {
    serviceMock = {
      list: vi.fn().mockReturnValue(
        of({
          content: [],
          page: { number: 0, size: 20, totalElements: 0, totalPages: 0 },
        }),
      ),
      resolve: vi.fn(),
      resolveGroup: vi.fn(),
      release: vi.fn(),
    };
    authMock = { getUserEmail: vi.fn().mockReturnValue('user@example.com') };
    confirmDialogMock = { confirm: vi.fn().mockResolvedValue(true) };

    await TestBed.configureTestingModule({
      imports: [PendingTradesTableComponent],
      providers: [
        { provide: PendingTradeService, useValue: serviceMock },
        { provide: AuthService, useValue: authMock },
        { provide: ConfirmDialogService, useValue: confirmDialogMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(PendingTradesTableComponent);
    component = fixture.componentInstance;
  });

  it('loads the first page of pending trades on init and emits the count', () => {
    const emitSpy = vi.spyOn(component.countChange, 'emit');
    serviceMock.list.mockReturnValue(
      of({
        content: [trade()],
        page: { number: 0, size: 20, totalElements: 1, totalPages: 1 },
      }),
    );

    fixture.detectChanges();

    expect(serviceMock.list).toHaveBeenCalledWith(
      'user@example.com',
      'PENDING',
      0,
      20,
    );
    expect(component.trades().length).toBe(1);
    expect(emitSpy).toHaveBeenCalledWith(1);
  });

  it('cancels the pending page and requests a count when switching filters mid-load', () => {
    const pending = new Subject();
    serviceMock.list.mockReturnValueOnce(pending);
    const fallback = vi.spyOn(component.countUnavailable, 'emit');
    fixture.detectChanges();
    expect(pending.observed).toBe(true);
    component.onStatusFilterChange('RECORDED');
    expect(pending.observed).toBe(false);
    expect(fallback).toHaveBeenCalledTimes(1);
    expect(component.loading()).toBe(false);
  });

  it('surfaces a load error without throwing', () => {
    serviceMock.list.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 500 })),
    );

    fixture.detectChanges();

    expect(component.loadError()).toContain('Pending trades');
    expect(component.loading()).toBe(false);
  });

  it('resolving a row with RECORD calls resolve without confirmation', async () => {
    fixture.detectChanges();
    const t = trade();
    component.toggleExpand(t);
    component.selectDraftResolution('RECORD');
    serviceMock.resolve.mockReturnValue(
      of({
        id: t.id,
        status: 'RECORDED',
        resolution: 'RECORD',
        alreadyResolved: false,
        releasedCount: 0,
        message: 'Resolved.',
      }),
    );

    await component.submitRow(t);

    expect(confirmDialogMock.confirm).not.toHaveBeenCalled();
    expect(serviceMock.resolve).toHaveBeenCalledWith('user@example.com', t.id, {
      resolution: 'RECORD',
    });
    expect(component.resolveOutcome()?.tone).toBe('success');
  });

  it('resolving a row as NOT_A_TRADE requires confirmation and skips the call when cancelled', async () => {
    fixture.detectChanges();
    const t = trade();
    component.toggleExpand(t);
    component.selectDraftResolution('NOT_A_TRADE');
    confirmDialogMock.confirm.mockResolvedValueOnce(false);

    await component.submitRow(t);

    expect(confirmDialogMock.confirm).toHaveBeenCalled();
    expect(serviceMock.resolve).not.toHaveBeenCalled();
  });

  it('release() calls the release endpoint and reports recorded rows', () => {
    fixture.detectChanges();
    serviceMock.release.mockReturnValue(
      of({ recorded: ['a'], stillPending: [], failed: {}, message: 'Done.' }),
    );
    const emitSpy = vi.spyOn(component.tradeResolved, 'emit');

    component.release();

    expect(serviceMock.release).toHaveBeenCalledWith('user@example.com');
    expect(component.releaseResult()?.recorded).toEqual(['a']);
    expect(emitSpy).toHaveBeenCalled();
  });

  it('refresh() reloads the current page', () => {
    fixture.detectChanges();
    serviceMock.list.mockClear();

    component.refresh();

    expect(serviceMock.list).toHaveBeenCalledWith(
      'user@example.com',
      'PENDING',
      0,
      20,
    );
  });

  it('defaults INSIDE_TENDER_WINDOW rows to TENDER and sends acceptedQuantity', async () => {
    const tenderRow = trade({
      id: 't-buyback',
      reasonCode: 'INSIDE_TENDER_WINDOW',
      quantity: 10,
    });
    serviceMock.list.mockReturnValue(
      of({
        content: [tenderRow],
        page: { number: 0, size: 20, totalElements: 1, totalPages: 1 },
      }),
    );
    serviceMock.resolve.mockReturnValue(
      of({
        id: 't-buyback',
        groupId: null,
        status: 'RECORDED',
        resolution: 'TENDER',
        alreadyResolved: false,
        releasedCount: 1,
        message: 'Tender recorded',
      }),
    );

    fixture.detectChanges();
    component.toggleExpand(tenderRow);
    expect(component.draft.resolution).toBe('TENDER');
    expect(component.choicesForRow(tenderRow)[0].value).toBe('TENDER');

    component.draft.acceptedQuantity = '4';
    expect(component.canSubmitRow(tenderRow)).toBe(true);
    await component.submitRow(tenderRow);

    expect(serviceMock.resolve).toHaveBeenCalledWith(
      'user@example.com',
      't-buyback',
      { resolution: 'TENDER', acceptedQuantity: 4 },
    );
  });
});
