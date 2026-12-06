import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AccountHolderService } from '@core/services/account-holder.service';
import { AuthService } from '@core/services/auth.service';
import { NotificationService } from '@core/services/notification.service';
import { TaxFilingService } from '../../services/tax-filing.service';
import { TaxProfilesPanelComponent } from './tax-profiles-panel.component';

describe('TaxProfilesPanelComponent', () => {
  let component: TaxProfilesPanelComponent;
  let fixture: ComponentFixture<TaxProfilesPanelComponent>;
  const isDemoSignal = signal(false);

  let taxServiceMock: {
    createProfile: ReturnType<typeof vi.fn>;
    replaceProfile: ReturnType<typeof vi.fn>;
  };
  let holderServiceMock: { getAccountHolders: ReturnType<typeof vi.fn> };
  let notificationMock: { addNotification: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    isDemoSignal.set(false);
    taxServiceMock = {
      createProfile: vi.fn().mockReturnValue(
        of({
          id: 'p-1',
          name: 'Thiru',
          maskedPan: 'XXXXX1234F',
          kind: 'INDIVIDUAL',
          dateOfBirth: '1992-05-10',
          residentialStatus: 'RESIDENT',
          disability: null,
          dateOfDeath: null,
          accountHolderId: 'h-1',
        }),
      ),
      replaceProfile: vi.fn().mockReturnValue(
        of({
          id: 'p-1',
          name: 'Thiru Updated',
          maskedPan: 'XXXXX1234F',
          kind: 'INDIVIDUAL',
          dateOfBirth: '1992-05-10',
          residentialStatus: 'RESIDENT',
          disability: null,
          dateOfDeath: null,
          accountHolderId: 'h-1',
        }),
      ),
    };
    holderServiceMock = {
      getAccountHolders: vi
        .fn()
        .mockReturnValue(of([{ id: 'h-1', name: 'Self', own: true }])),
    };
    notificationMock = { addNotification: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [TaxProfilesPanelComponent],
      providers: [
        { provide: TaxFilingService, useValue: taxServiceMock },
        { provide: AccountHolderService, useValue: holderServiceMock },
        { provide: AuthService, useValue: { isDemo: isDemoSignal } },
        { provide: NotificationService, useValue: notificationMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(TaxProfilesPanelComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('validates PAN format and INDIVIDUAL dateOfBirth before calling createProfile', () => {
    component.openCreateForm();
    component.name.set('Thiru');
    component.pan.set('INVALID');
    component.saveProfile();
    expect(component.formError()).toContain('10-character PAN');
    expect(taxServiceMock.createProfile).not.toHaveBeenCalled();

    component.pan.set('ABCDE1234F');
    component.dateOfBirth.set('');
    component.saveProfile();
    expect(component.formError()).toContain('Date of birth');
    expect(taxServiceMock.createProfile).not.toHaveBeenCalled();

    component.dateOfBirth.set('1992-05-10');
    const emitted = vi.fn();
    component.profilesChanged.subscribe(emitted);
    component.saveProfile();

    expect(taxServiceMock.createProfile).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Thiru',
        pan: 'ABCDE1234F',
        accountHolderId: 'h-1',
      }),
    );
    expect(emitted).toHaveBeenCalledTimes(1);
  });

  it('surfaces RFC 9457 error on save failure without closing form', () => {
    taxServiceMock.createProfile.mockReturnValueOnce(
      throwError(() => ({ error: { detail: 'PAN already registered' } })),
    );
    component.openCreateForm();
    component.name.set('Thiru');
    component.pan.set('ABCDE1234F');
    component.dateOfBirth.set('1992-05-10');
    component.saveProfile();

    expect(component.formError()).toBe('PAN already registered');
    expect(component.formOpen()).toBe(true);
  });

  it('blocks profile creation/edit in Demo mode with zero API calls', () => {
    isDemoSignal.set(true);
    component.openCreateForm();
    expect(component.formOpen()).toBe(false);

    component.saveProfile();
    expect(taxServiceMock.createProfile).not.toHaveBeenCalled();
  });
});
