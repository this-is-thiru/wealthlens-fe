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
import { TempTransactionsTableComponent } from '../temp-transactions-table/temp-transactions-table.component';
import { HeldTradesTableComponent } from '../held-trades-table/held-trades-table.component';
import { AddCorporateActionComponent } from '../add-corporate-action/add-corporate-action.component';
import { CorporateActionListComponent } from '../corporate-action-list/corporate-action-list.component';
import { ExpansionPanelComponent } from '@shared/components/expansion-panel/expansion-panel.component';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { TabItem, TabsComponent } from '@shared/ui/tabs/tabs.component';
import { TransactionService } from '@services/transaction.service';
import { AuthService } from '@services/auth.service';

type Tab = 'temporary' | 'held-trades' | 'add-action' | 'list-actions';

@Component({
  selector: 'app-temp-corporate-tabs',
  standalone: true,
  imports: [
    CommonModule,
    TempTransactionsTableComponent,
    HeldTradesTableComponent,
    AddCorporateActionComponent,
    CorporateActionListComponent,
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

  @ViewChild(TempTransactionsTableComponent)
  tempTable?: TempTransactionsTableComponent;

  @ViewChild(HeldTradesTableComponent)
  heldTradesTable?: HeldTradesTableComponent;

  @ViewChild(CorporateActionListComponent)
  listActionsComponent?: CorporateActionListComponent;

  activeTab: Tab = 'temporary';

  private readonly transactionService = inject(TransactionService);
  private readonly authService = inject(AuthService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly subscriptions = new Subscription();

  /** Temporary rows waiting for review; null until first known */
  pendingCount: number | null = null;
  /** Open held trades waiting for answer; null until first known */
  heldCount: number | null = null;
  tabs: TabItem[] = [];

  ngOnInit(): void {
    this.tabs = this.buildTabs();
    this.loadHeldCount();
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  get isSuperUser(): boolean {
    return this.authService.isSuperUserRole();
  }

  get panelSubtitle(): string {
    const parts: string[] = [];
    if (this.pendingCount && this.pendingCount > 0) {
      parts.push(
        `${this.pendingCount} temporary transaction${this.pendingCount === 1 ? '' : 's'}`,
      );
    }
    if (this.heldCount && this.heldCount > 0) {
      parts.push(
        `${this.heldCount} held trade${this.heldCount === 1 ? '' : 's'}`,
      );
    }
    return parts.length
      ? `${parts.join(' · ')} need review before reaching your portfolio`
      : 'Review temporary transactions, resolve held trades, and apply corporate actions';
  }

  private buildTabs(): TabItem[] {
    const items: TabItem[] = [
      {
        label: 'Temporary',
        value: 'temporary',
        icon: 'database',
        badge: this.pendingCount || undefined,
      },
      {
        label: 'Held Trades',
        value: 'held-trades',
        icon: 'alert-triangle',
        badge: this.heldCount || undefined,
      },
      { label: 'All Actions', value: 'list-actions', icon: 'file-text' },
    ];
    if (this.isSuperUser) {
      items.push({ label: 'Add Action', value: 'add-action', icon: 'plus' });
    }
    return items;
  }

  onPendingCount(count: number): void {
    this.pendingCount = count;
    this.tabs = this.buildTabs();
    this.cdr.markForCheck();
  }

  onHeldCount(count: number): void {
    this.heldCount = count;
    this.tabs = this.buildTabs();
    this.cdr.markForCheck();
  }

  loadPendingCount(): void {
    if (!this.userEmail) return;
    const sub = this.transactionService
      .getTemporaryTransactions(this.userEmail)
      .pipe(finalize(() => this.cdr.markForCheck()))
      .subscribe({
        next: (rows) => this.onPendingCount(rows.length),
        error: () => this.cdr.markForCheck(),
      });
    this.subscriptions.add(sub);
  }

  loadHeldCount(): void {
    if (!this.userEmail) return;
    const sub = this.transactionService
      .getOpenHeldTradesCount(this.userEmail)
      .pipe(finalize(() => this.cdr.markForCheck()))
      .subscribe({
        next: (count) => this.onHeldCount(count),
        error: () => this.cdr.markForCheck(),
      });
    this.subscriptions.add(sub);
  }

  onTabChange(tab: Tab): void {
    if (tab === 'add-action' && !this.isSuperUser) return;
    this.activeTab = tab;
    if (this.uiTabs) {
      this.uiTabs.value = tab;
    }
    this.cdr.markForCheck();
    this.cdr.detectChanges();
    if (tab !== 'temporary' && this.pendingCount === null) {
      this.loadPendingCount();
    }
    if (tab !== 'held-trades' && this.heldCount === null) {
      this.loadHeldCount();
    }
  }

  onActionApplied(): void {
    this.loadHeldCount();
    this.dataChanged.emit();
  }

  onHeldTradeResolved(): void {
    this.loadPendingCount();
    this.dataChanged.emit();
  }

  onActionAdded(): void {
    this.listActionsComponent?.refresh();
  }

  refresh(): void {
    if (this.tempTable) {
      this.tempTable.refresh();
    } else {
      this.loadPendingCount();
    }
    if (this.heldTradesTable) {
      this.heldTradesTable.refresh();
    } else {
      this.loadHeldCount();
    }
    this.listActionsComponent?.refresh();
  }
}
