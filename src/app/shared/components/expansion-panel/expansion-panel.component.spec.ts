import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { ExpansionPanelComponent } from './expansion-panel.component';
import { ExpansionPanelRegistryService } from './expansion-panel-registry.service';

describe('ExpansionPanelComponent', () => {
  let component: ExpansionPanelComponent;
  let fixture: ComponentFixture<ExpansionPanelComponent>;
  let registry: ExpansionPanelRegistryService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ExpansionPanelComponent],
    }).compileComponents();

    registry = TestBed.inject(ExpansionPanelRegistryService);
    fixture = TestBed.createComponent(ExpansionPanelComponent);
    component = fixture.componentInstance;
    component.title = 'Holdings';
    fixture.detectChanges();
  });

  it('auto-registers on init, syncs setExpanded/toggleExpansion with registry, and unregisters on destroy', () => {
    expect(registry.panelCount()).toBe(1);
    expect(registry.allExpanded()).toBe(true);

    const emitted = vi.fn();
    component.isExpandedChange.subscribe(emitted);

    registry.collapseAll();
    expect(component.isExpanded).toBe(false);
    expect(emitted).toHaveBeenCalledWith(false);
    expect(registry.allExpanded()).toBe(false);

    component.toggleExpansion();
    expect(component.isExpanded).toBe(true);
    expect(emitted).toHaveBeenCalledWith(true);
    expect(registry.allExpanded()).toBe(true);

    fixture.destroy();
    expect(registry.panelCount()).toBe(0);
  });
});
