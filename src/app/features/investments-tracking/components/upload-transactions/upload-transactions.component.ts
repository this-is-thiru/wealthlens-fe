import {
  Component,
  EventEmitter,
  Input,
  OnDestroy,
  OnInit,
  Output,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subscription } from 'rxjs';
import { ExpansionPanelComponent } from '@shared/components/expansion-panel/expansion-panel.component';
import { AlertComponent } from '@shared/ui/alert/alert.component';
import { ToastType } from '@models/toast.model';
import { AuthService } from '@services/auth.service';
import { PendingTradeService } from '../../services/pending-trade.service';
import { BrokerTradebookUploadComponent } from '../broker-tradebook-upload/broker-tradebook-upload.component';

import { ImportPeriodRequest } from '../../models/portfolio-workflows.model';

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
  @Input() importPeriod: ImportPeriodRequest | null = null;
  @Input() showToast?: (message: string, type: ToastType) => void;
  @Output() uploadComplete = new EventEmitter<void>();

  private readonly pendingTradeService = inject(PendingTradeService);
  private readonly authService = inject(AuthService);
  private readonly subscriptions = new Subscription();

  readonly pendingTradeCount = signal(0);
  hasSelectedFile = false;

  get hasUploadBlockers(): boolean {
    return this.pendingTradeCount() > 0;
  }

  ngOnInit(): void {
    this.checkPreUploadBlockers();
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  onFileSelectedChange(selected: boolean): void {
    this.hasSelectedFile = selected;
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
        this.pendingTradeCount.set(count ?? 0);
      },
      error: () => {
        this.pendingTradeCount.set(0);
      },
    });
    this.subscriptions.add(sub);
  }
}
