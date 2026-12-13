import { Injectable, computed, signal } from '@angular/core';

export interface ControllableExpansionPanel {
  readonly isExpanded: boolean;
  setExpanded(expanded: boolean): void;
}

/**
 * Tracks all currently mounted `<app-expansion-panel>` instances on the active page
 * so page-level quick controls (e.g. Expand All / Collapse All) work automatically
 * across routes without per-page wiring.
 */
@Injectable({
  providedIn: 'root',
})
export class ExpansionPanelRegistryService {
  private readonly panels = new Set<ControllableExpansionPanel>();
  private readonly version = signal(0);

  readonly panelCount = computed(() => {
    this.version();
    return this.panels.size;
  });

  readonly hasMultiplePanels = computed(() => this.panelCount() >= 2);

  readonly allExpanded = computed(() => {
    this.version();
    if (this.panels.size === 0) return false;
    for (const panel of this.panels) {
      if (!panel.isExpanded) return false;
    }
    return true;
  });

  register(panel: ControllableExpansionPanel): void {
    this.panels.add(panel);
    this.bump();
  }

  unregister(panel: ControllableExpansionPanel): void {
    if (this.panels.delete(panel)) {
      this.bump();
    }
  }

  notifyChanged(): void {
    this.bump();
  }

  expandAll(): void {
    this.setAll(true);
  }

  collapseAll(): void {
    this.setAll(false);
  }

  toggleAll(): void {
    this.setAll(!this.allExpanded());
  }

  private setAll(expanded: boolean): void {
    for (const panel of this.panels) {
      panel.setExpanded(expanded);
    }
    this.bump();
  }

  private bump(): void {
    this.version.update((v) => v + 1);
  }
}
