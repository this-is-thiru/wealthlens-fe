import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { providePrimeNG } from 'primeng/config';
import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { ModalComponent } from './modal.component';

@Component({
  standalone: true,
  imports: [ModalComponent],
  template: `
    <button id="outer-trigger" type="button" (click)="openFirst.set(true)">
      Open first
    </button>

    <ui-modal
      [open]="openFirst()"
      title="First Modal"
      [dismissible]="true"
      (closed)="openFirst.set(false)"
    >
      <input id="first-input" type="text" />
      <button id="nested-trigger" type="button" (click)="openSecond.set(true)">
        Open second
      </button>
    </ui-modal>

    <ui-modal
      [open]="openSecond()"
      title="Second Modal"
      [dismissible]="true"
      (closed)="openSecond.set(false)"
    >
      <button id="second-action" type="button">Second Action</button>
    </ui-modal>
  `,
})
class StackedModalHostComponent {
  readonly openFirst = signal(false);
  readonly openSecond = signal(false);
}

describe('ModalComponent', () => {
  let component: ModalComponent;
  let fixture: ComponentFixture<ModalComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ModalComponent, StackedModalHostComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideNoopAnimations(),
        providePrimeNG(),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ModalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('sets role="dialog", aria-modal="true", and aria-labelledby linked to the title', () => {
    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('title', 'Sign in');
    fixture.detectChanges();

    const panel = fixture.nativeElement.querySelector(
      '.ui-modal__panel',
    ) as HTMLElement;
    const titleEl = fixture.nativeElement.querySelector(
      '.ui-modal__title',
    ) as HTMLElement;

    expect(panel.getAttribute('role')).toBe('dialog');
    expect(panel.getAttribute('aria-modal')).toBe('true');
    expect(panel.getAttribute('aria-labelledby')).toBe(titleEl.id);
    expect(titleEl.textContent?.trim()).toBe('Sign in');
  });

  it('traps Tab and Shift+Tab inside the topmost stacked modal and restores focus on close', async () => {
    const hostFixture = TestBed.createComponent(StackedModalHostComponent);
    hostFixture.detectChanges();

    const outerTrigger = hostFixture.nativeElement.querySelector(
      '#outer-trigger',
    ) as HTMLButtonElement;
    outerTrigger.focus();
    expect(document.activeElement).toBe(outerTrigger);

    // Open first modal
    hostFixture.componentInstance.openFirst.set(true);
    hostFixture.detectChanges();
    await Promise.resolve();

    const nestedTrigger = document.getElementById(
      'nested-trigger',
    ) as HTMLButtonElement;
    nestedTrigger.focus();
    expect(document.activeElement).toBe(nestedTrigger);

    // Open second stacked modal from nestedTrigger
    hostFixture.componentInstance.openSecond.set(true);
    hostFixture.detectChanges();
    await Promise.resolve();

    const panels = document.querySelectorAll<HTMLElement>('.ui-modal__panel');
    expect(panels.length).toBe(2);
    const secondPanel = panels[1];
    const secondCloseBtn = secondPanel.querySelector(
      '.ui-modal__close',
    ) as HTMLButtonElement;
    const secondActionBtn = secondPanel.querySelector(
      '#second-action',
    ) as HTMLButtonElement;

    // Tab from last element wraps to first element inside second modal
    secondActionBtn.focus();
    const tabEvent = new KeyboardEvent('keydown', {
      key: 'Tab',
      cancelable: true,
    });
    document.dispatchEvent(tabEvent);
    expect(tabEvent.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(secondCloseBtn);

    // Shift+Tab from first element wraps to last element inside second modal
    const shiftTabEvent = new KeyboardEvent('keydown', {
      key: 'Tab',
      shiftKey: true,
      cancelable: true,
    });
    document.dispatchEvent(shiftTabEvent);
    expect(shiftTabEvent.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(secondActionBtn);

    // Close second modal -> focus restores to nestedTrigger inside first modal
    hostFixture.componentInstance.openSecond.set(false);
    hostFixture.detectChanges();
    expect(document.activeElement).toBe(nestedTrigger);

    // Close first modal -> focus restores to outerTrigger
    hostFixture.componentInstance.openFirst.set(false);
    hostFixture.detectChanges();
    expect(document.activeElement).toBe(outerTrigger);

    hostFixture.destroy();
  });
});
