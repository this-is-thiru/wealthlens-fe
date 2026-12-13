import { TestBed } from '@angular/core/testing';
import {
  ControllableExpansionPanel,
  ExpansionPanelRegistryService,
} from './expansion-panel-registry.service';

class StubPanel implements ControllableExpansionPanel {
  constructor(public isExpanded = true) {}
  setExpanded(expanded: boolean): void {
    this.isExpanded = expanded;
  }
}

describe('ExpansionPanelRegistryService', () => {
  let service: ExpansionPanelRegistryService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ExpansionPanelRegistryService);
  });

  it('tracks panel count and requires at least 2 panels for hasMultiplePanels', () => {
    const p1 = new StubPanel(true);
    const p2 = new StubPanel(true);

    expect(service.panelCount()).toBe(0);
    expect(service.hasMultiplePanels()).toBe(false);
    expect(service.allExpanded()).toBe(false);

    service.register(p1);
    expect(service.panelCount()).toBe(1);
    expect(service.hasMultiplePanels()).toBe(false);
    expect(service.allExpanded()).toBe(true);

    service.register(p2);
    expect(service.panelCount()).toBe(2);
    expect(service.hasMultiplePanels()).toBe(true);
    expect(service.allExpanded()).toBe(true);

    service.unregister(p2);
    expect(service.panelCount()).toBe(1);
    expect(service.hasMultiplePanels()).toBe(false);
  });

  it('expands, collapses, and toggles all registered panels together', () => {
    const p1 = new StubPanel(true);
    const p2 = new StubPanel(false);
    service.register(p1);
    service.register(p2);

    expect(service.allExpanded()).toBe(false);

    // Toggle when mixed -> expands all
    service.toggleAll();
    expect(p1.isExpanded).toBe(true);
    expect(p2.isExpanded).toBe(true);
    expect(service.allExpanded()).toBe(true);

    // Toggle when all expanded -> collapses all
    service.toggleAll();
    expect(p1.isExpanded).toBe(false);
    expect(p2.isExpanded).toBe(false);
    expect(service.allExpanded()).toBe(false);

    // Explicit expandAll & collapseAll
    service.expandAll();
    expect(service.allExpanded()).toBe(true);
    service.collapseAll();
    expect(p1.isExpanded).toBe(false);
    expect(p2.isExpanded).toBe(false);
  });
});
