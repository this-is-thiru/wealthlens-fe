import {
  Component,
  Input,
  Output,
  EventEmitter,
  ViewChild,
  OnInit,
  OnDestroy,
  inject,
  ChangeDetectorRef,
} from '@angular/core';
import { Subscription } from 'rxjs';
import { finalize } from 'rxjs/operators';
import { CommonModule } from '@angular/common';
import { PendingTradesTableComponent } from '../pending-trades-table/pending-trades-table.component';
import { CorporateActionPerformFormComponent } from '../corporate-action-perform-form/corporate-action-perform-form.component';
import { HoldingCorrectionsListComponent } from '../holding-corrections-list/holding-corrections-list.component';
import { TradeAmendmentsPanelComponent } from '../trade-amendments-panel/trade-amendments-panel.component';
import { CorporateActionListComponent } from '../corporate-action-list/corporate-action-list.component';
import { SecurityMovementsPanelComponent } from '../security-movements-panel/security-movements-panel.component';
import { CustodyTransfersPanelComponent } from '../custody-transfers-panel/custody-transfers-panel.component';
import { ExpansionPanelComponent } from '@shared/components/expansion-panel/expansion-panel.component';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { TabItem, TabsComponent } from '@shared/ui/tabs/tabs.component';
import { PendingTradeService } from '../../services/pending-trade.service';
import { AuthService } from '@services/auth.service';

type Tab = 'pending' | 'list-actions' | 'amendments' | 'movements';

@Component({
  selector: 'app-temp-corporate-tabs',
  standalone: true,
  imports: [
    CommonModule,
    PendingTradesTableComponent,
    CorporateActionPerformFormComponent,
    HoldingCorrectionsListComponent,
    TradeAmendmentsPanelComponent,
    CorporateActionListComponent,
    SecurityMovementsPanelComponent,
    CustodyTransfersPanelComponent,
    ExpansionPanelComponent,
    LucideIconsModule,
    TabsComponent,
  ],
  templateUrl: './temp-corporate-tabs.component.html',
})
export class TempCorporateTabsComponent implements OnInit, OnDestroy {
  @Input() userEmail = '';
  @Output() dataChanged = new EventEmitter<void>();

  @ViewChild(TabsComponent) uiTabs?: TabsComponent;

  @ViewChild(PendingTradesTableComponent)
  pendingTradesTable?: PendingTradesTableComponent;

  @ViewChild(CorporateActionListComponent)
  listActionsComponent?: CorporateActionListComponent;

  @ViewChild(HoldingCorrectionsListComponent)
  holdingCorrectionsList?: HoldingCorrectionsListComponent;

  @ViewChild(TradeAmendmentsPanelComponent)
  tradeAmendmentsPanel?: TradeAmendmentsPanelComponent;

  @ViewChild(SecurityMovementsPanelComponent)
  securityMovementsPanel?: SecurityMovementsPanelComponent;

  @ViewChild(CustodyTransfersPanelComponent)
  custodyTransfersPanel?: CustodyTransfersPanelComponent;

  activeTab: Tab = 'pending';
  fixesSubView: 'amendments' | 'corrections' = 'amendments';
  movementsSubView: 'movements' | 'transfers' = 'movements';

  private readonly pendingTradeService = inject(PendingTradeService);
  private readonly authService = inject(AuthService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly subscriptions = new Subscription();

  /** Open (status=PENDING) pending trades; null until first known. */
  pendingTradeCount: number | null = null;
  tabs: TabItem[] = [];

  ngOnInit(): void {
    this.tabs = this.buildTabs();
    this.loadPendingTradeCount();
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  get panelSubtitle(): string {
    if (this.pendingTradeCount && this.pendingTradeCount > 0) {
      return `${this.pendingTradeCount} pending trade${this.pendingTradeCount === 1 ? '' : 's'} need review before reaching your portfolio`;
    }
    return 'Review pending trades, apply corporate actions, and check holding corrections';
  }

  private buildTabs(): TabItem[] {
    return [
      {
        label: 'Pending Trades',
        value: 'pending',
        icon: 'alert-triangle',
        badge: this.pendingTradeCount || undefined,
      },
      { label: 'Corporate Actions', value: 'list-actions', icon: 'file-text' },
      { label: 'Trade Fixes & History', value: 'amendments', icon: 'edit' },
      { label: 'Movements & Transfers', value: 'movements', icon: 'layers' },
    ];
  }

  onPendingTradeCount(count: number): void {
    const hadZero = this.pendingTradeCount === 0;
    this.pendingTradeCount = count;
    this.tabs = this.buildTabs();
    if (hadZero && count > 0 && this.activeTab !== 'pending') {
      this.onTabChange('pending');
      return;
    }
    this.cdr.markForCheck();
  }

  loadPendingTradeCount(): void {
    const email = this.userEmail || this.authService.getUserEmail();
    if (!email) return;
    const sub = this.pendingTradeService
      .getOpenPendingCount(email)
      .pipe(finalize(() => this.cdr.markForCheck()))
      .subscribe({
        next: (count) => this.onPendingTradeCount(count),
        error: () => this.cdr.markForCheck(),
      });
    this.subscriptions.add(sub);
  }

  onTabChange(tab: Tab): void {
    this.activeTab = tab;
    if (this.uiTabs) {
      this.uiTabs.value = tab;
    }
    this.cdr.markForCheck();
    this.cdr.detectChanges();
    if (tab !== 'pending' && this.pendingTradeCount === null) {
      this.loadPendingTradeCount();
    }
  }

  onActionApplied(): void {
    this.loadPendingTradeCount();
    this.dataChanged.emit();
  }

  onTradeResolved(): void {
    this.loadPendingTradeCount();
    this.dataChanged.emit();
  }

  onActionAdded(): void {
    this.listActionsComponent?.refresh();
  }

  refresh(): void {
    if (this.pendingTradesTable) {
      this.pendingTradesTable.refresh();
    } else {
      this.loadPendingTradeCount();
    }
    this.listActionsComponent?.refresh();
    this.holdingCorrectionsList?.refresh();
    this.tradeAmendmentsPanel?.refresh();
    this.securityMovementsPanel?.refresh();
    this.custodyTransfersPanel?.refresh();
  }
}
