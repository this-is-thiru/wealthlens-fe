import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';
import { AdminPrivacyService } from '../../services/admin-privacy.service';
import { formatDateAsBackendUtc } from '../../utils/admin-datetime.util';
import { AdminPrivacyPanelComponent } from './admin-privacy-panel.component';

describe('AdminPrivacyPanelComponent', () => {
  let component: AdminPrivacyPanelComponent;
  let fixture: ComponentFixture<AdminPrivacyPanelComponent>;
  let privacyServiceMock: {
    getUnansweredGrievances: ReturnType<typeof vi.fn>;
    answerGrievance: ReturnType<typeof vi.fn>;
    getErasureReceipt: ReturnType<typeof vi.fn>;
    reapplyErasures: ReturnType<typeof vi.fn>;
    postBreachNotice: ReturnType<typeof vi.fn>;
    getBreachReport: ReturnType<typeof vi.fn>;
    markBoardFirstIntimated: ReturnType<typeof vi.fn>;
    markBoardReportSent: ReturnType<typeof vi.fn>;
    recordBoardExtension: ReturnType<typeof vi.fn>;
    recordBreachEmailed: ReturnType<typeof vi.fn>;
  };
  let confirmDialogMock: { confirm: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    privacyServiceMock = {
      getUnansweredGrievances: vi.fn().mockReturnValue(
        of([
          {
            id: 'grv-1',
            email: 'user@test.com',
            text: 'Fix my profile',
            receivedAt: '2026-12-06T07:00:00',
            respondBy: '2026-12-20T07:00:00',
            answer: null,
            contact: 'privacy@wealthlens.com',
          },
        ]),
      ),
      answerGrievance: vi.fn().mockReturnValue(of({ id: 'grv-1' })),
      getErasureReceipt: vi.fn().mockReturnValue(
        of({
          email: 'held@test.com',
          requestedAt: '2026-12-01T10:00:00',
          erasedFrom: '2027-12-01T10:00:00',
          erasedAt: null,
          contact: 'privacy@wealthlens.com',
        }),
      ),
      reapplyErasures: vi.fn().mockReturnValue(
        of({
          snapshotTakenAt: '2026-12-06T10:00:00',
          accountsErased: ['a@test.com'],
          accountsHeld: [],
          profiles: [],
        }),
      ),
      postBreachNotice: vi.fn().mockReturnValue(
        of({
          id: 'bn-99',
          text: {
            description: 'D',
            consequences: 'C',
            mitigation: 'M',
            safetyMeasures: 'S',
          },
          becameAwareAt: '2026-12-06T10:00:00',
          scope: 'LISTED',
          affected: ['u@test.com'],
          postedAt: '2026-12-06T10:05:00',
          board: {
            reportDueAt: '2026-12-09T10:00:00',
            extensionReference: null,
            firstIntimatedAt: null,
            reportSentAt: null,
          },
        }),
      ),
      getBreachReport: vi.fn().mockReturnValue(
        of({
          breach: {
            id: 'bn-99',
            text: {
              description: 'D',
              consequences: 'C',
              mitigation: 'M',
              safetyMeasures: 'S',
            },
            becameAwareAt: '2026-12-06T10:00:00',
            scope: 'LISTED',
            affected: ['u@test.com'],
            postedAt: '2026-12-06T10:05:00',
            board: {
              reportDueAt: '2026-12-09T10:00:00',
              extensionReference: null,
              firstIntimatedAt: null,
              reportSentAt: null,
            },
          },
          intimations: [],
        }),
      ),
      markBoardFirstIntimated: vi.fn().mockReturnValue(of({ id: 'bn-99' })),
      markBoardReportSent: vi.fn().mockReturnValue(of({ id: 'bn-99' })),
      recordBoardExtension: vi.fn().mockReturnValue(of({ id: 'bn-99' })),
      recordBreachEmailed: vi.fn().mockReturnValue(
        of({
          breach: {
            id: 'bn-99',
            text: {
              description: 'D',
              consequences: 'C',
              mitigation: 'M',
              safetyMeasures: 'S',
            },
            becameAwareAt: '2026-12-06T10:00:00',
            scope: 'LISTED',
            affected: ['u@test.com'],
            postedAt: '2026-12-06T10:05:00',
            board: {
              reportDueAt: '2026-12-09T10:00:00',
              extensionReference: null,
              firstIntimatedAt: null,
              reportSentAt: null,
            },
          },
          intimations: [],
        }),
      ),
    };
    confirmDialogMock = { confirm: vi.fn().mockResolvedValue(true) };

    await TestBed.configureTestingModule({
      imports: [AdminPrivacyPanelComponent],
      providers: [
        { provide: AdminPrivacyService, useValue: privacyServiceMock },
        { provide: ConfirmDialogService, useValue: confirmDialogMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AdminPrivacyPanelComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('loads unanswered grievances on init and removes answered grievance on submit', () => {
    expect(privacyServiceMock.getUnansweredGrievances).toHaveBeenCalledTimes(1);
    expect(component.grievances()).toHaveLength(1);

    component.answerDrafts['grv-1'] = 'Updated successfully';
    component.submitGrievanceAnswer('grv-1');

    expect(privacyServiceMock.answerGrievance).toHaveBeenCalledWith('grv-1', {
      text: 'Updated successfully',
    });
    expect(component.grievances()).toHaveLength(0);
  });

  it('converts local snapshotTakenAt to UTC and enforces Danger confirmation for reapplyErasures', async () => {
    component.snapshotTakenAtLocal = '2026-06-15T14:25:30';
    const expectedUtc = formatDateAsBackendUtc(
      new Date(2026, 5, 15, 14, 25, 30, 0),
    );

    confirmDialogMock.confirm.mockResolvedValueOnce(false);
    await component.reapplyErasures();
    expect(privacyServiceMock.reapplyErasures).not.toHaveBeenCalled();

    confirmDialogMock.confirm.mockResolvedValueOnce(true);
    await component.reapplyErasures();
    expect(privacyServiceMock.reapplyErasures).toHaveBeenCalledWith({
      snapshotTakenAt: expectedUtc,
    });
  });

  it('posts breach notice with converted UTC becameAwareAt, captures noticeId, and runs Board milestones', async () => {
    component.breachForm = {
      description: 'Desc',
      consequences: 'Cons',
      mitigation: 'Mit',
      safetyMeasures: 'Safe',
      becameAwareAtLocal: '2026-06-15T14:25:00',
      scope: 'LISTED',
      emailsText: 'u@test.com',
    };
    const expectedUtc = formatDateAsBackendUtc(
      new Date(2026, 5, 15, 14, 25, 0, 0),
    );

    await component.postBreachNotice();
    expect(privacyServiceMock.postBreachNotice).toHaveBeenCalledWith(
      expect.objectContaining({
        becameAwareAt: expectedUtc,
        scope: 'LISTED',
        emails: ['u@test.com'],
      }),
    );
    expect(component.lookupNoticeId()).toBe('bn-99');
    expect(privacyServiceMock.getBreachReport).toHaveBeenCalledWith('bn-99');

    await component.markBoardIntimated();
    expect(privacyServiceMock.markBoardFirstIntimated).toHaveBeenCalledWith(
      'bn-99',
    );

    await component.markBoardReportSent();
    expect(privacyServiceMock.markBoardReportSent).toHaveBeenCalledWith(
      'bn-99',
    );

    component.extensionDueAtLocal.set('2026-06-20T10:00:00');
    component.extensionReference.set('DPB-2026-1');
    await component.recordBoardExtension();
    expect(privacyServiceMock.recordBoardExtension).toHaveBeenCalledWith(
      'bn-99',
      {
        reportDueAt: formatDateAsBackendUtc(new Date(2026, 5, 20, 10, 0, 0, 0)),
        reference: 'DPB-2026-1',
      },
    );

    component.emailedAddressesText.set('u@test.com');
    await component.recordBreachEmailed();
    expect(privacyServiceMock.recordBreachEmailed).toHaveBeenCalledWith(
      'bn-99',
      { emails: ['u@test.com'] },
    );
  });
});
