import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { AuthService } from '@core/services/auth.service';
import { NotificationService } from '@services/notification.service';
import { ItrProfileReferencesPanelComponent } from './itr-profile-references-panel.component';
import { ItrWorkspaceM2Service } from '../../services/itr-workspace-m2.service';

describe('ItrProfileReferencesPanelComponent', () => {
  let fixture: ComponentFixture<ItrProfileReferencesPanelComponent>;
  let component: ItrProfileReferencesPanelComponent;
  let isDemoSignal: ReturnType<typeof signal<boolean>>;

  const m2ServiceMock = {
    listFamilyMembers: vi.fn(),
    createFamilyMember: vi.fn(),
    replaceFamilyMember: vi.fn(),
    listEmployers: vi.fn(),
    createEmployer: vi.fn(),
    replaceEmployer: vi.fn(),
    listLandlords: vi.fn(),
    createLandlord: vi.fn(),
    replaceLandlord: vi.fn(),
    listLenders: vi.fn(),
    createLender: vi.fn(),
    replaceLender: vi.fn(),
    listBankAccounts: vi.fn(),
    createBankAccount: vi.fn(),
    replaceBankAccount: vi.fn(),
  };

  const notificationsMock = { addNotification: vi.fn() };

  beforeEach(async () => {
    vi.clearAllMocks();
    isDemoSignal = signal(false);
    m2ServiceMock.listFamilyMembers.mockReturnValue(of([]));
    m2ServiceMock.listBankAccounts.mockReturnValue(of([]));

    await TestBed.configureTestingModule({
      imports: [ItrProfileReferencesPanelComponent],
      providers: [
        { provide: ItrWorkspaceM2Service, useValue: m2ServiceMock },
        { provide: AuthService, useValue: { isDemo: isDemoSignal } },
        { provide: NotificationService, useValue: notificationsMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ItrProfileReferencesPanelComponent);
    component = fixture.componentInstance;
    component.profileId = 'prof-1';
    component.ngOnChanges({
      profileId: {
        currentValue: 'prof-1',
        previousValue: '',
        firstChange: true,
        isFirstChange: () => true,
      },
    });
    fixture.detectChanges();
  });

  it('rejects unmasked bank account numbers before HTTP', () => {
    component.selectTab('bank-accounts');
    component.openCreateForm();
    component.formName = 'HDFC';
    component.formMaskedNumber = '123456789012';
    component.saveEntity();

    expect(component.formError()).toContain('XXXX1234');
    expect(m2ServiceMock.createBankAccount).not.toHaveBeenCalled();

    m2ServiceMock.createBankAccount.mockReturnValue(of({ id: 'b-1' }));
    component.formMaskedNumber = 'XXXX1234';
    component.saveEntity();
    expect(m2ServiceMock.createBankAccount).toHaveBeenCalled();
  });

  it('blocks create/edit in Demo mode', () => {
    isDemoSignal.set(true);
    component.openCreateForm();
    expect(component.showForm()).toBe(false);
    expect(notificationsMock.addNotification).toHaveBeenCalledWith(
      'Demo mode',
      expect.any(String),
      'info',
    );
  });
});
