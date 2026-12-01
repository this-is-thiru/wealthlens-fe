import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  Output,
  SimpleChanges,
  inject,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';

export type ModalSize = 'sm' | 'md' | 'lg';

let nextModalId = 0;

const FOCUSABLE_SELECTOR = [
  'button:not([disabled])',
  '[href]',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

/**
 * Generic modal shell (overlay scrim + panel + optional close button) with
 * WCAG 2.1 AA dialog ARIA attributes, stacked Escape & Tab focus trapping,
 * and focus restoration on close/destroy.
 *
 * Content projection:
 *  - `[modalHeader]` — title area (optional; falls back to plain `title` input)
 *  - default slot — body
 *  - `[modalFooter]` — action buttons row
 */
@Component({
  selector: 'ui-modal',
  standalone: true,
  imports: [CommonModule, LucideIconsModule],
  templateUrl: './modal.component.html',
  styleUrl: './modal.component.css',
})
export class ModalComponent
  implements OnInit, OnChanges, AfterViewInit, OnDestroy
{
  private host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly titleId = `ui-modal-title-${nextModalId++}`;

  @Input() open = false;
  @Input() title = '';
  @Input() size: ModalSize = 'md';
  @Input() dismissible = true;
  @Output() closed = new EventEmitter<void>();

  private previouslyFocusedElement: HTMLElement | null = null;
  private isViewInitialized = false;

  // Render at the top of the page: a `position: fixed` overlay inside an
  // ancestor with a transform/filter (e.g. entrance animations) would be
  // positioned relative to that ancestor instead of the viewport.
  ngOnInit(): void {
    document.body.appendChild(this.host.nativeElement);
  }

  ngAfterViewInit(): void {
    this.isViewInitialized = true;
    if (this.open) {
      this.onOpened();
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (!this.isViewInitialized || !changes['open']) {
      return;
    }
    const prev = Boolean(changes['open'].previousValue);
    const curr = Boolean(changes['open'].currentValue);
    if (!prev && curr) {
      this.onOpened();
    } else if (prev && !curr) {
      this.restoreFocus();
    }
  }

  ngOnDestroy(): void {
    this.restoreFocus();
    this.host.nativeElement.remove();
  }

  @HostListener('document:keydown.escape')
  handleEscape(): void {
    if (this.open && this.dismissible && this.isTopmost()) {
      this.close();
    }
  }

  @HostListener('document:keydown', ['$event'])
  handleKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Tab' || !this.open || !this.isTopmost()) {
      return;
    }

    const panel = this.getPanel();
    if (!panel) return;

    const focusables = this.getFocusableElements(panel);
    if (focusables.length === 0) {
      event.preventDefault();
      panel.focus();
      return;
    }

    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = document.activeElement as HTMLElement | null;

    if (event.shiftKey) {
      if (!active || active === first || !panel.contains(active)) {
        event.preventDefault();
        last.focus();
      }
    } else if (!active || active === last || !panel.contains(active)) {
      event.preventDefault();
      first.focus();
    }
  }

  // A stacked modal (e.g. confirm dialog or privacy notice) handles Escape and Tab on its own
  private isTopmost(): boolean {
    const open = Array.from(document.querySelectorAll('ui-modal')).filter(
      (el) => el.querySelector(':scope > .ui-modal__backdrop'),
    );
    return open[open.length - 1] === this.host.nativeElement;
  }

  private onOpened(): void {
    const active = document.activeElement;
    if (
      active instanceof HTMLElement &&
      !this.host.nativeElement.contains(active)
    ) {
      this.previouslyFocusedElement = active;
    }
    queueMicrotask(() => {
      if (this.open && this.isTopmost()) {
        this.focusFirstElement();
      }
    });
  }

  private focusFirstElement(): void {
    const panel = this.getPanel();
    if (!panel) return;

    const focusables = this.getFocusableElements(panel);
    if (focusables.length > 0) {
      focusables[0].focus();
    } else {
      panel.focus();
    }
  }

  private restoreFocus(): void {
    const target = this.previouslyFocusedElement;
    this.previouslyFocusedElement = null;
    if (target?.isConnected) {
      target.focus();
    }
  }

  private getPanel(): HTMLElement | null {
    return this.host.nativeElement.querySelector<HTMLElement>(
      '.ui-modal__panel',
    );
  }

  private getFocusableElements(panel: HTMLElement): HTMLElement[] {
    return Array.from(
      panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
    ).filter((el) => el.tabIndex >= 0);
  }

  close(): void {
    this.closed.emit();
  }

  handleBackdropClick(): void {
    if (this.dismissible) {
      this.close();
    }
  }
}
