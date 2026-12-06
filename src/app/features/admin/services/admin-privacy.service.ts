import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { BaseurlService } from '@core/services/baseurl.service';
import {
  AccountErasureReceipt,
  AdminGrievanceReceipt,
  BoardExtension,
  BreachCase,
  BreachEmails,
  BreachNoticeRequest,
  BreachReport,
  ErasureReapplication,
  GrievanceStatement,
  ReappliedErasures,
} from '../models/admin-privacy.model';

/**
 * Strictly `SUPER_USER`-only `@AdminApi` client for all 10 DPDP Privacy Admin endpoints
 * under `/api/v1/admin/privacy/*`. Zero Demo/mock fallback.
 */
@Injectable({
  providedIn: 'root',
})
export class AdminPrivacyService {
  private readonly http = inject(HttpClient);
  private readonly baseurl = inject(BaseurlService);

  private get privacyBase(): string {
    return `${this.baseurl.getBaseUrl()}/api/v1/admin/privacy`;
  }

  // --- GrievanceQueueController (2 endpoints) ---

  getUnansweredGrievances(): Observable<AdminGrievanceReceipt[]> {
    return this.http.get<AdminGrievanceReceipt[]>(
      `${this.privacyBase}/grievances`,
    );
  }

  answerGrievance(
    grievanceId: string,
    statement: GrievanceStatement,
  ): Observable<AdminGrievanceReceipt> {
    return this.http.post<AdminGrievanceReceipt>(
      `${this.privacyBase}/grievances/${encodeURIComponent(grievanceId)}/answer`,
      statement,
    );
  }

  // --- AccountErasureAdminController (2 endpoints) ---

  getErasureReceipt(email: string): Observable<AccountErasureReceipt> {
    return this.http.get<AccountErasureReceipt>(
      `${this.privacyBase}/erasure/users/${encodeURIComponent(email)}`,
    );
  }

  reapplyErasures(
    reapplication: ErasureReapplication,
  ): Observable<ReappliedErasures> {
    return this.http.post<ReappliedErasures>(
      `${this.privacyBase}/erasure/reapply`,
      reapplication,
    );
  }

  // --- BreachNoticeController (6 endpoints) ---

  postBreachNotice(request: BreachNoticeRequest): Observable<BreachCase> {
    return this.http.post<BreachCase>(
      `${this.privacyBase}/breach-notices`,
      request,
    );
  }

  getBreachReport(noticeId: string): Observable<BreachReport> {
    return this.http.get<BreachReport>(
      `${this.privacyBase}/breach-notices/${encodeURIComponent(noticeId)}/report`,
    );
  }

  markBoardFirstIntimated(noticeId: string): Observable<BreachCase> {
    return this.http.post<BreachCase>(
      `${this.privacyBase}/breach-notices/${encodeURIComponent(noticeId)}/board-intimated`,
      null,
    );
  }

  markBoardReportSent(noticeId: string): Observable<BreachCase> {
    return this.http.post<BreachCase>(
      `${this.privacyBase}/breach-notices/${encodeURIComponent(noticeId)}/board-report-sent`,
      null,
    );
  }

  recordBoardExtension(
    noticeId: string,
    extension: BoardExtension,
  ): Observable<BreachCase> {
    return this.http.post<BreachCase>(
      `${this.privacyBase}/breach-notices/${encodeURIComponent(noticeId)}/board-extension`,
      extension,
    );
  }

  recordBreachEmailed(
    noticeId: string,
    emailed: BreachEmails,
  ): Observable<BreachReport> {
    return this.http.post<BreachReport>(
      `${this.privacyBase}/breach-notices/${encodeURIComponent(noticeId)}/emailed`,
      emailed,
    );
  }
}
