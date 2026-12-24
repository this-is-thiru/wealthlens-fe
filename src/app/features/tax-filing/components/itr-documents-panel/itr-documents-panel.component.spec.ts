import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { AuthService } from '@core/services/auth.service';
import { NotificationService } from '@services/notification.service';
import { ItrDocumentsPanelComponent } from './itr-documents-panel.component';
import { ItrWorkspaceM2Service } from '../../services/itr-workspace-m2.service';

describe('ItrDocumentsPanelComponent', () => {
  let fixture: ComponentFixture<ItrDocumentsPanelComponent>;
  let component: ItrDocumentsPanelComponent;
  let isDemoSignal: ReturnType<typeof signal<boolean>>;

  const m2ServiceMock = {
    uploadDocument: vi.fn(),
    getDocumentParse: vi.fn(),
    confirmDocumentParse: vi.fn(),
  };
  const notificationsMock = { addNotification: vi.fn() };

  beforeEach(async () => {
    vi.clearAllMocks();
    isDemoSignal = signal(false);

    await TestBed.configureTestingModule({
      imports: [ItrDocumentsPanelComponent],
      providers: [
        { provide: ItrWorkspaceM2Service, useValue: m2ServiceMock },
        { provide: AuthService, useValue: { isDemo: isDemoSignal } },
        { provide: NotificationService, useValue: notificationsMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ItrDocumentsPanelComponent);
    component = fixture.componentInstance;
    component.profileId = 'prof-1';
    component.taxYear = 2026;
    fixture.detectChanges();
  });

  it('enforces .pdf for Form 130 and .txt for TRACES_STATEMENT', () => {
    component.onTypeChange('TRACES_STATEMENT');
    expect(component.acceptedExtension).toBe('.txt');

    const badEvent = {
      target: { files: [new File(['%PDF'], 'wrong.pdf')] },
    } as unknown as Event;
    component.onFileSelected(badEvent);
    expect(component.fileError()).toContain('.txt');
    expect(component.selectedFile()).toBeNull();
  });

  it('uploads document, inspects parse, and submits ConfirmationRequest', () => {
    const pdf = new File(['%PDF-1.4'], 'form130.pdf');
    component.selectedFile.set(pdf);
    m2ServiceMock.uploadDocument.mockReturnValue(
      of({
        documentId: 'doc-99',
        profileId: 'prof-1',
        taxYear: '2026-27',
        documentType: 'FORM_130',
        pages: 3,
        uploadedAt: '2026-03-10T10:00:00',
        newlyStored: true,
      }),
    );
    m2ServiceMock.getDocumentParse.mockReturnValue(
      of({
        documentId: 'doc-99',
        state: 'READ',
        employeePan: 'MATCHES',
        confirmed: false,
        reading: {
          attemptId: 'att-1',
          outcome: 'PARSED',
          fields: [
            {
              path: 'salary.gross',
              rawText: '14,50,000',
              value: '1450000',
              confidence: 0.98,
              page: 1,
            },
          ],
          unmappedText: [],
          notes: [],
        },
      }),
    );
    m2ServiceMock.confirmDocumentParse.mockReturnValue(
      of({
        documentId: 'doc-99',
        state: 'READ',
        employeePan: 'MATCHES',
        confirmed: true,
        reading: null,
      }),
    );

    component.uploadDocument();
    expect(component.sessionDocuments().length).toBe(1);
    expect(component.activeParse()?.employeePan).toBe('MATCHES');

    component.setFieldDecision('salary.gross', 'correct');
    component.setCorrectedValue('salary.gross', '1500000');
    component.submitConfirmation();

    expect(m2ServiceMock.confirmDocumentParse).toHaveBeenCalledWith('doc-99', {
      attemptId: 'att-1',
      accepted: [],
      corrected: { 'salary.gross': '1500000' },
      rejected: [],
    });
    expect(component.activeParse()?.confirmed).toBe(true);
  });

  it('blocks upload and confirm in Demo mode', () => {
    isDemoSignal.set(true);
    component.selectedFile.set(new File(['%PDF'], 'a.pdf'));
    component.uploadDocument();
    expect(m2ServiceMock.uploadDocument).not.toHaveBeenCalled();
  });
});
