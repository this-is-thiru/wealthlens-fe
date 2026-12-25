import { CorporateActionDto } from '@models/corporate-action.model';
import { CommonModule } from '@angular/common';
import { Component, ViewChild, signal } from '@angular/core';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { AddCorporateActionComponent } from '@features/investments-tracking/components/add-corporate-action/add-corporate-action.component';
import { CorporateActionListComponent } from '@features/investments-tracking/components/corporate-action-list/corporate-action-list.component';
import { StagedCorporateActionsPanelComponent } from '../../components/staged-corporate-actions-panel/staged-corporate-actions-panel.component';
import { TabItem, TabsComponent } from '@shared/ui/tabs/tabs.component';

export type AdminCorporateActionsTab = 'list' | 'add' | 'staged';

@Component({
  selector: 'app-admin-corporate-actions',
  standalone: true,
  imports: [
    CommonModule,
    LucideIconsModule,
    TabsComponent,
    CorporateActionListComponent,
    AddCorporateActionComponent,
    StagedCorporateActionsPanelComponent,
  ],
  templateUrl: './admin-corporate-actions.component.html',
})
export class AdminCorporateActionsComponent {
  @ViewChild(CorporateActionListComponent)
  corporateActionList?: CorporateActionListComponent;

  registeredActions?: CorporateActionDto[];
  readonly tabs: TabItem[] = [
    { label: 'Registered Actions', value: 'list', icon: 'Database' },
    { label: 'Add Corporate Action', value: 'add', icon: 'plus' },
    { label: 'Staged Review Queue', value: 'staged', icon: 'inbox' },
  ];

  readonly activeTab = signal<AdminCorporateActionsTab>('list');

  onTabChange(tab: string): void {
    if (tab === 'list' || tab === 'add' || tab === 'staged') {
      const list = this.corporateActionList;
      this.registeredActions =
        tab === 'add' && list && !list.isLoading() && !list.loadError()
          ? list.actions()
          : undefined;
      this.activeTab.set(tab);
    }
  }

  onActionAdded(): void {
    // The newly mounted list reads the updated registry once.
    this.onTabChange('list');
  }
}
