import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { of, Subject } from 'rxjs';
import { vi } from 'vitest';
import { AuthService } from '@core/services/auth.service';
import { NotificationService } from '@services/notification.service';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';
import { ItrProfileErasurePanelComponent } from './itr-profile-erasure-panel.component';
import { ItrWorkspaceService } from '../../services/itr-workspace.service';
import { TaxpayerProfileResponse } from '../../models/tax-filing.model';
import { ErasureReceipt } from '../../models/itr-workspace.model';

describe('ItrProfileErasurePanelComponent', () => {
  let fixture: ComponentFixture<ItrProfileErasurePanelComponent>;
  let component: ItrProfileErasurePanelComponent;
  let isDemoSignal: ReturnType<typeof signal<boolean>>;

  const profile: TaxpayerProfileResponse = {
    id: 'prof-1',
    name: 'Thiru',
    maskedPan: 'XXXXX1234F',
    kind: 'INDIVIDUAL',
    dateOfBirth: '1992-05-10',
    residentialStatus: 'RESIDENT',
    disability: null,
    dateOfDeath: null,
    accountHolderId: null,
  };

  const receipt: ErasureReceipt = {
    profileId: 'prof-1',
    requestedAt: '2026-12-06T14:20:00Z',
    eraseOn: '2027-12-06T14:20:00Z',
    erased: ['the profile', 'every draft of every year'],
    heldUntilThen: 'Held unread for 1 year per DPDP Rules 2025 r.8(3).',
    contact: 'privacy@wealthlens.com',
  };

  const workspaceServiceMock = {
    requestProfileErasure: vi.fn(),
  };
  const confirmDialogMock = {
    confirm: vi.fn(),
  };
  const notificationsMock = {
    addNotification: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    isDemoSignal = signal(false);

    await TestBed.configureTestingModule({
      imports: [ItrProfileErasurePanelComponent],
      providers: [
        { provide: ItrWorkspaceService, useValue: workspaceServiceMock },
        { provide: AuthService, useValue: { isDemo: isDemoSignal } },
        { provide: ConfirmDialogService, useValue: confirmDialogMock },
        { provide: NotificationService, useValue: notificationsMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ItrProfileErasurePanelComponent);
    component = fixture.componentInstance;
    component.profile = profile;
    fixture.detectChanges();
  });

  it('requires exact typed profile name and Danger confirmation before calling requestProfileErasure', async () => {
    component.typedName.set('thiru'); // wrong case
    expect(component.nameMatches()).toBe(false);
    await component.requestErasure();
    expect(confirmDialogMock.confirm).not.toHaveBeenCalled();

    component.typedName.set('Thiru');
    expect(component.nameMatches()).toBe(true);
    confirmDialogMock.confirm.mockResolvedValue(false);
    await component.requestErasure();
    expect(workspaceServiceMock.requestProfileErasure).not.toHaveBeenCalled();
  });

  it('displays 202 Accepted receipt, emits profileErased, and prevents duplicate submissions', async () => {
    const subject = new Subject<ErasureReceipt>();
    workspaceServiceMock.requestProfileErasure.mockReturnValue(
      subject.asObservable(),
    );
    confirmDialogMock.confirm.mockResolvedValue(true);

    const erasedSpy = vi.fn();
    component.profileErased.subscribe(erasedSpy);

    component.typedName.set('Thiru');
    const first = component.requestErasure();
    await first;
    expect(component.erasing()).toBe(true);

    // Duplicate click while in flight must be ignored
    await component.requestErasure();
    expect(workspaceServiceMock.requestProfileErasure).toHaveBeenCalledTimes(1);

    subject.next(receipt);
    subject.complete();

    expect(component.erasing()).toBe(false);
    expect(component.receipt()?.eraseOn).toBe('2027-12-06T14:20:00Z');
    expect(erasedSpy).toHaveBeenCalledWith('prof-1');
  });

  it('blocks erasure completely in Demo mode', async () => {
    isDemoSignal.set(true);
    component.typedName.set('Thiru');
    await component.requestErasure();
    expect(confirmDialogMock.confirm).not.toHaveBeenCalled();
    expect(workspaceServiceMock.requestProfileErasure).not.toHaveBeenCalled();
  });

  it('copies the erasure receipt to clipboard', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    workspaceServiceMock.requestProfileErasure.mockReturnValue(of(receipt));
    confirmDialogMock.confirm.mockResolvedValue(true);

    component.typedName.set('Thiru');
    await component.requestErasure();
    await component.copyReceipt();

    expect(writeText).toHaveBeenCalledWith(
      expect.stringContaining('2027-12-06T14:20:00Z'),
    );
    expect(component.copied()).toBe(true);
  });
});
