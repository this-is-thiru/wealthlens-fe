import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { BaseurlService } from '@core/services/baseurl.service';
import {
  ChargeBreakdownResponse,
  UserCharge,
  ChargeReconciliationResponse,
  ChargeAccount,
  ChargeSchedule,
  ChargeScheduleRequest,
  ChargeScheduleDrift,
  ChargeInstrumentDrift,
  ChargeSeedReport,
  AmcChargeFrequency,
} from '@features/broker-charges/models/broker-charges.model';

/** `SUPER_USER`-only calls under `/api/v1/admin/charges`. The demo account cannot open the admin area. */
@Injectable({
  providedIn: 'root',
})
export class AdminChargesService {
  private readonly http = inject(HttpClient);
  private readonly baseUrlService = inject(BaseurlService);

  private get apiUrl(): string {
    return this.baseUrlService.getBaseUrl();
  }

  getAdminUserChargeReconciliation(
    email: string,
  ): Observable<ChargeReconciliationResponse> {
    return this.http.get<ChargeReconciliationResponse>(
      `${this.apiUrl}/api/v1/admin/charges/user-charges/users/${encodeURIComponent(email)}/reconciliation`,
    );
  }

  getAdminUserChargeGaps(email: string): Observable<UserCharge[]> {
    return this.http.get<UserCharge[]>(
      `${this.apiUrl}/api/v1/admin/charges/user-charges/users/${encodeURIComponent(email)}/gaps`,
    );
  }

  getAdminUserChargeContractNote(
    email: string,
    transactionId: string,
  ): Observable<ChargeBreakdownResponse> {
    return this.http.get<ChargeBreakdownResponse>(
      `${this.apiUrl}/api/v1/admin/charges/user-charges/users/${encodeURIComponent(email)}/transaction/${encodeURIComponent(transactionId)}`,
    );
  }

  closeSchedule(code: string, endDate: string): Observable<ChargeSchedule> {
    const params = new HttpParams().set('endDate', endDate);
    return this.http.patch<ChargeSchedule>(
      `${this.apiUrl}/api/v1/admin/charges/charge-schedules/${encodeURIComponent(code)}/close`,
      {},
      { params },
    );
  }

  seedCharges(): Observable<ChargeSeedReport> {
    return this.http.post<ChargeSeedReport>(
      `${this.apiUrl}/api/v1/admin/charges/seed`,
      {},
    );
  }

  getScheduleDrift(): Observable<ChargeScheduleDrift[]> {
    return this.http.get<ChargeScheduleDrift[]>(
      `${this.apiUrl}/api/v1/admin/charges/charge-schedules/drift`,
    );
  }

  applyShippedSchedule(scheduleCode: string): Observable<ChargeScheduleDrift> {
    return this.http.put<ChargeScheduleDrift>(
      `${this.apiUrl}/api/v1/admin/charges/charge-schedules/${encodeURIComponent(scheduleCode)}/shipped`,
      null,
    );
  }

  getInstrumentProfileDrift(): Observable<ChargeInstrumentDrift[]> {
    return this.http.get<ChargeInstrumentDrift[]>(
      `${this.apiUrl}/api/v1/admin/charges/instrument-profiles/drift`,
    );
  }

  applyShippedInstrumentProfile(
    stockCode: string,
    startDate: string,
  ): Observable<ChargeInstrumentDrift> {
    const params = new HttpParams().set('startDate', startDate);
    return this.http.put<ChargeInstrumentDrift>(
      `${this.apiUrl}/api/v1/admin/charges/instrument-profiles/${encodeURIComponent(stockCode)}/shipped`,
      null,
      { params },
    );
  }

  publishSchedule(schedule: ChargeScheduleRequest): Observable<ChargeSchedule> {
    const payload: ChargeScheduleRequest = {
      scheduleCode: schedule.scheduleCode,
      brokerName: schedule.brokerName,
      startDate: schedule.startDate,
      rules: schedule.rules,
      ...(schedule.assetType ? { assetType: schedule.assetType } : {}),
      ...(schedule.segment ? { segment: schedule.segment } : {}),
      ...(schedule.exchange ? { exchange: schedule.exchange } : {}),
      ...(schedule.planCode ? { planCode: schedule.planCode } : {}),
      ...(schedule.endDate ? { endDate: schedule.endDate } : {}),
      ...(schedule.status ? { status: schedule.status } : {}),
      ...(schedule.requiresInstrumentProfile !== undefined
        ? { requiresInstrumentProfile: schedule.requiresInstrumentProfile }
        : {}),
      ...(schedule.verifiedOn ? { verifiedOn: schedule.verifiedOn } : {}),
      ...(schedule.sourceUrl ? { sourceUrl: schedule.sourceUrl } : {}),
    };

    return this.http.post<ChargeSchedule>(
      `${this.apiUrl}/api/v1/admin/charges/charge-schedules`,
      payload,
    );
  }

  getAmcDue(
    frequency: AmcChargeFrequency | string,
    billedThrough: string,
  ): Observable<ChargeAccount[]> {
    const params = new HttpParams()
      .set('frequency', frequency)
      .set('billedThrough', billedThrough);

    return this.http.get<ChargeAccount[]>(
      `${this.apiUrl}/api/v1/admin/charges/charge-accounts/due`,
      { params },
    );
  }

  imposeAmc(
    frequency: AmcChargeFrequency | string,
    billedThrough: string,
  ): Observable<ChargeAccount[]> {
    const params = new HttpParams()
      .set('frequency', frequency)
      .set('billedThrough', billedThrough);

    return this.http.post<ChargeAccount[]>(
      `${this.apiUrl}/api/v1/admin/charges/amc/impose`,
      {},
      { params },
    );
  }
}
