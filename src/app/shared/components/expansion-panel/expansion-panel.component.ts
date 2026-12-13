import {
  ChangeDetectorRef,
  Component,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  Output,
  inject,
} from '@angular/core';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import {
  ControllableExpansionPanel,
  ExpansionPanelRegistryService,
} from './expansion-panel-registry.service';

@Component({
  selector: 'app-expansion-panel',
  standalone: true,
  imports: [LucideIconsModule],
  templateUrl: './expansion-panel.component.html',
  styleUrls: ['./expansion-panel.component.scss'],
})
export class ExpansionPanelComponent
  implements OnInit, OnChanges, OnDestroy, ControllableExpansionPanel
{
  private readonly registry = inject(ExpansionPanelRegistryService);
  private readonly cdr = inject(ChangeDetectorRef);

  // Panel title and optional subtitle
  @Input({ required: true }) title!: string;
  @Input() subtitle?: string;

  // Lucide icon name (e.g. 'TrendingUp', 'Upload', etc.)
  @Input() titleIcon = '';

  // Background class for icon container
  @Input() iconBgClass = 'bg-[#282828]';

  // Default expansion state
  @Input() isExpanded = true;
  @Output() isExpandedChange = new EventEmitter<boolean>();

  ngOnInit(): void {
    this.registry.register(this);
  }

  ngOnChanges(): void {
    this.registry.notifyChanged();
  }

  ngOnDestroy(): void {
    this.registry.unregister(this);
  }

  toggleExpansion(): void {
    this.setExpanded(!this.isExpanded);
  }

  setExpanded(expanded: boolean): void {
    if (this.isExpanded === expanded) return;
    this.isExpanded = expanded;
    this.isExpandedChange.emit(this.isExpanded);
    this.registry.notifyChanged();
    this.cdr.markForCheck();
  }
}
