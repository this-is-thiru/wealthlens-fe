import { CommonModule } from '@angular/common';
import { Component, ViewChild, signal } from '@angular/core';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { AddCorporateActionComponent } from '@features/investments-tracking/components/add-corporate-action/add-corporate-action.component';
import { CorporateActionListComponent } from '@features/investments-tracking/components/corporate-action-list/corporate-action-list.component';
import { TabItem, TabsComponent } from '@shared/ui/tabs/tabs.component';

export type AdminCorporateActionsTab = 'list' | 'add';

@Component({
  selector: 'app-admin-corporate-actions',
  standalone: true,
  imports: [
    CommonModule,
    LucideIconsModule,
    TabsComponent,
    CorporateActionListComponent,
    AddCorporateActionComponent,
  ],
  templateUrl: './admin-corporate-actions.component.html',
})
export class AdminCorporateActionsComponent {
  @ViewChild(CorporateActionListComponent)
  corporateActionList?: CorporateActionListComponent;

  readonly tabs: TabItem[] = [
    { label: 'Registered Actions', value: 'list', icon: 'Database' },
    { label: 'Add Corporate Action', value: 'add', icon: 'plus' },
  ];

  readonly activeTab = signal<AdminCorporateActionsTab>('list');

  onTabChange(tab: string): void {
    if (tab === 'list' || tab === 'add') {
      this.activeTab.set(tab);
    }
  }

  onActionAdded(): void {
    this.activeTab.set('list');
    setTimeout(() => {
      this.corporateActionList?.refresh();
    });
  }
}
