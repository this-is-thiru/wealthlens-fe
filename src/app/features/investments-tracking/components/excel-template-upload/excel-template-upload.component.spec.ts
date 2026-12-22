import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpResponse } from '@angular/common/http';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { TransactionService } from '@services/transaction.service';
import { AuthService } from '@services/auth.service';
import { NotificationService } from '@services/notification.service';
import { ExcelTemplateUploadComponent } from './excel-template-upload.component';

describe('ExcelTemplateUploadComponent (archived standalone)', () => {
  let component: ExcelTemplateUploadComponent;
  let fixture: ComponentFixture<ExcelTemplateUploadComponent>;
  let transactionMock: {
    downloadTemplate: ReturnType<typeof vi.fn>;
    uploadTransactions: ReturnType<typeof vi.fn>;
    interpretUploadResponse: ReturnType<typeof vi.fn>;
    classifyUploadError: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    transactionMock = {
      downloadTemplate: vi
        .fn()
        .mockReturnValue(
          of({ blob: new Blob(['xlsx']), filename: 'template.xlsx' }),
        ),
      uploadTransactions: vi
        .fn()
        .mockReturnValue(of(new HttpResponse({ body: 'Uploaded 2 trades' }))),
      interpretUploadResponse: vi.fn().mockReturnValue({
        tone: 'success',
        title: 'Done',
        message: 'Uploaded 2 trades',
        details: [],
      }),
      classifyUploadError: vi
        .fn()
        .mockReturnValue({ title: 'Error', message: 'Failed' }),
    };

    await TestBed.configureTestingModule({
      imports: [ExcelTemplateUploadComponent],
      providers: [
        { provide: TransactionService, useValue: transactionMock },
        {
          provide: AuthService,
          useValue: { getUserEmail: () => 'user@example.com' },
        },
        {
          provide: NotificationService,
          useValue: { addNotification: vi.fn() },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ExcelTemplateUploadComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('rejects non-xlsx files and uploads valid xlsx files', () => {
    component.onFilePicked(new File(['csv'], 'trades.csv'));
    expect(component.file).toBeNull();
    expect(component.fileError()).toContain('.xlsx');

    const validFile = new File(['xlsx'], 'trades.xlsx');
    vi.spyOn(component, 'parseWorkbook').mockResolvedValue(undefined);
    component.onFilePicked(validFile);
    expect(component.file).toBe(validFile);

    const emitted = vi.fn();
    component.uploadComplete.subscribe(emitted);
    component.startUpload();
    expect(transactionMock.uploadTransactions).toHaveBeenCalledWith(
      'user@example.com',
      validFile,
      'Q1',
    );
    expect(emitted).toHaveBeenCalledTimes(1);
  });
});
