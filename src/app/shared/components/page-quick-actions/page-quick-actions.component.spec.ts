import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PageQuickActionsComponent } from './page-quick-actions.component';
import {
  ControllableExpansionPanel,
  ExpansionPanelRegistryService,
} from '@shared/components/expansion-panel/expansion-panel-registry.service';

class FakePanel implements ControllableExpansionPanel {
  constructor(public isExpanded = true) {}
  setExpanded(expanded: boolean): void {
    this.isExpanded = expanded;
  }
}

describe('PageQuickActionsComponent', () => {
  let fixture: ComponentFixture<PageQuickActionsComponent>;
  let registry: ExpansionPanelRegistryService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PageQuickActionsComponent],
    }).compileComponents();

    registry = TestBed.inject(ExpansionPanelRegistryService);
    fixture = TestBed.createComponent(PageQuickActionsComponent);
    fixture.detectChanges();
  });

  it('hides the dock when fewer than 2 panels are registered and shows it at >= 2 panels', () => {
    expect(fixture.nativeElement.querySelector('aside')).toBeNull();

    const p1 = new FakePanel(true);
    registry.register(p1);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('aside')).toBeNull();

    const p2 = new FakePanel(true);
    registry.register(p2);
    fixture.detectChanges();
    const button = fixture.nativeElement.querySelector(
      'aside button',
    ) as HTMLButtonElement | null;
    expect(button).not.toBeNull();
    expect(button?.getAttribute('aria-label')).toBe('Collapse all sections');

    button?.click();
    fixture.detectChanges();
    expect(p1.isExpanded).toBe(false);
    expect(p2.isExpanded).toBe(false);
    expect(button?.getAttribute('aria-label')).toBe('Expand all sections');

    button?.click();
    fixture.detectChanges();
    expect(p1.isExpanded).toBe(true);
    expect(p2.isExpanded).toBe(true);
  });
});
