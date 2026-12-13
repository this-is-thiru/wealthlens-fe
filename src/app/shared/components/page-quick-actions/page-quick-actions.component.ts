import { Component, inject } from '@angular/core';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { ExpansionPanelRegistryService } from '@shared/components/expansion-panel/expansion-panel-registry.service';

/**
 * Floating right-edge dock providing page-level quick controls.
 * Currently exposes Expand All / Collapse All for pages with >= 2 `<app-expansion-panel>`
 * sections, structured as an extensible vertical action rail for future page tools.
 */
@Component({
  selector: 'app-page-quick-actions',
  standalone: true,
  imports: [LucideIconsModule],
  templateUrl: './page-quick-actions.component.html',
})
export class PageQuickActionsComponent {
  readonly panelRegistry = inject(ExpansionPanelRegistryService);

  toggleAllPanels(): void {
    this.panelRegistry.toggleAll();
  }
}
