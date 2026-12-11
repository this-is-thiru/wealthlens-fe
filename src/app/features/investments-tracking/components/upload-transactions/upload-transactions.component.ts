import {
  ChangeDetectorRef,
  Component,
  EventEmitter,
  Input,
  OnDestroy,
  OnInit,
  Output,
  inject,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subscription } from 'rxjs';
import { ExpansionPanelComponent } from '@shared/components/expansion-panel/expansion-panel.component';
import { AlertComponent } from '@shared/ui/alert/alert.component';
import { ToastType } from '@models/toast.model';
import { TransactionService } from '@services/transaction.service';
import { AuthService } from '@services/auth.service';
import { BrokerTradebookUploadComponent } from '../broker-tradebook-upload/broker-tradebook-upload.component';

@Component({
  selector: 'app-upload-transactions',
  standalone: true,
  imports: [
    CommonModule,
    ExpansionPanelComponent,
    AlertComponent,
    BrokerTradebookUploadComponent,
  ],
  templateUrl: './upload-transactions.component.html',
})
export class UploadTransactionsComponent implements OnInit, OnDestroy {
  @Input() expanded = true;
  @Input() showToast?: (message: string, type: ToastType) => void;
  @Output() uploadComplete = new EventEmitter<void>();

  private readonly transactionService = inject(TransactionService);
  private readonly authService = inject(AuthService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly subscriptions = new Subscription();

  pendingTempCount = 0;
  openHeldTradesCount = 0;
  hasSelectedFile = false;

  get hasUploadBlockers(): boolean {
    return this.pendingTempCount > 0 || this.openHeldTradesCount > 0;
  }

  ngOnInit(): void {
    this.checkPreUploadBlockers();
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  onFileSelectedChange(selected: boolean): void {
    this.hasSelectedFile = selected;
    this.cdr.markForCheck();
  }

  onBrokerImportComplete(): void {
    this.uploadComplete.emit();
    this.checkPreUploadBlockers();
  }

  checkPreUploadBlockers(): void {
    this.checkPendingTemporary();
    this.checkOpenHeldTrades();
  }

  private checkPendingTemporary(): void {
    const email = this.authService.getUserEmail();
    if (!email) return;
    const sub = this.transactionService
      .getTemporaryTransactions(email)
      .subscribe({
        next: (rows) => {
          this.pendingTempCount = rows?.length ?? 0;
          this.cdr.markForCheck();
        },
        error: () => {
          this.pendingTempCount = 0;
          this.cdr.markForCheck();
        },
      });
    this.subscriptions.add(sub);
  }

  private checkOpenHeldTrades(): void {
    const email = this.authService.getUserEmail();
    if (!email) return;
    const sub = this.transactionService
      .getOpenHeldTradesCount(email)
      .subscribe({
        next: (count) => {
          this.openHeldTradesCount = count ?? 0;
          this.cdr.markForCheck();
        },
        error: () => {
          this.openHeldTradesCount = 0;
          this.cdr.markForCheck();
        },
      });
    this.subscriptions.add(sub);
  }
}
