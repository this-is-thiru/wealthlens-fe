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
import { AuthService } from '@services/auth.service';
import { PendingTradeService } from '../../services/pending-trade.service';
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
  @Input() embedded = false;
  @Input() showToast?: (message: string, type: ToastType) => void;
  @Output() uploadComplete = new EventEmitter<void>();

  private readonly pendingTradeService = inject(PendingTradeService);
  private readonly authService = inject(AuthService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly subscriptions = new Subscription();

  pendingTradeCount = 0;
  hasSelectedFile = false;

  get hasUploadBlockers(): boolean {
    return this.pendingTradeCount > 0;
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
    const email = this.authService.getUserEmail();
    if (!email) return;
    const sub = this.pendingTradeService.getOpenPendingCount(email).subscribe({
      next: (count) => {
        this.pendingTradeCount = count ?? 0;
        this.cdr.markForCheck();
      },
      error: () => {
        this.pendingTradeCount = 0;
        this.cdr.markForCheck();
      },
    });
    this.subscriptions.add(sub);
  }
}
