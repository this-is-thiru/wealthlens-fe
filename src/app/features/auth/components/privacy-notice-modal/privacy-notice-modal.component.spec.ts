import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { PrivacyNoticeModalComponent } from './privacy-notice-modal.component';
import { PrivacyNotice } from '../../models/privacy-notice.model';

const MOCK_VERSION_HASH =
  '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08';

const MOCK_NOTICE: PrivacyNotice = {
  rights: [
    {
      right: 'Access and correction',
      section: 'Section 11 & 12',
      means: 'Contact the privacy officer or update your account.',
      endpoints: ['/api/v1/me/account/erasure'],
    },
  ],
  identifier: 'Registered email address',
  contact: 'privacy@wealthlens.in',
  grievanceResponseDays: 30,
  purposeLapse: 'P3Y',
  consent: {
    personalData: [
      { part: 'account', description: 'Email address and hashed password.' },
      { part: 'portfolio', description: 'Trade history and holdings.' },
    ],
    purpose: 'Track investments, compute capital gains, and simulate charges.',
    withdrawal: 'Request account erasure at any time.',
    boardComplaint:
      'You may lodge a complaint with the Data Protection Board of India.',
  },
  version: MOCK_VERSION_HASH,
};

describe('PrivacyNoticeModalComponent', () => {
  let component: PrivacyNoticeModalComponent;
  let fixture: ComponentFixture<PrivacyNoticeModalComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PrivacyNoticeModalComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(PrivacyNoticeModalComponent);
    component = fixture.componentInstance;
  });

  it('renders full DPDP Privacy Notice content and NEVER renders the version hash in DOM', () => {
    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('notice', MOCK_NOTICE);
    fixture.detectChanges();

    const text = document.body.textContent ?? '';
    const html = document.body.innerHTML;

    expect(text).toContain('Track investments, compute capital gains');
    expect(text).toContain('Email address and hashed password.');
    expect(text).toContain('Access and correction');
    expect(text).toContain('Request account erasure at any time.');
    expect(text).toContain('Data Protection Board of India');
    expect(text).toContain('privacy@wealthlens.in');
    expect(text).toContain('3 years after last sign-in');
    expect(text).toContain('Within 30 days');

    // Strict D2 assertion: neither complete hash nor prefix may appear anywhere in DOM
    expect(text).not.toContain(MOCK_VERSION_HASH);
    expect(text).not.toContain(MOCK_VERSION_HASH.slice(0, 8));
    expect(html).not.toContain(MOCK_VERSION_HASH);
    expect(html).not.toContain(MOCK_VERSION_HASH.slice(0, 8));
  });

  it('renders loading state when loading is true', () => {
    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('loading', true);
    fixture.detectChanges();

    expect(document.body.textContent).toContain('Loading privacy notice...');
  });

  it('renders error alert and emits retry when Retry is clicked', () => {
    const retrySpy = vi.fn();
    component.retry.subscribe(retrySpy);

    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('error', true);
    fixture.detectChanges();

    expect(document.body.textContent).toContain('Privacy notice unavailable');
    component.onRetry();
    expect(retrySpy).toHaveBeenCalledOnce();
  });

  it('emits closed when onClose is called', () => {
    const closedSpy = vi.fn();
    component.closed.subscribe(closedSpy);

    component.onClose();
    expect(closedSpy).toHaveBeenCalledOnce();
  });

  it('formats ISO-8601 purposeLapse values cleanly', () => {
    expect(component.formatPurposeLapse('P3Y')).toBe('3 years');
    expect(component.formatPurposeLapse('P1Y6M')).toBe('1 year, 6 months');
    expect(component.formatPurposeLapse('P30D')).toBe('30 days');
    expect(component.formatPurposeLapse('custom')).toBe('custom');
  });
});
