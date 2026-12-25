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

  @Input() pendingTradeCount = signal<number | null>(null);
  hasSelectedFile = false;

  get hasUploadBlockers(): boolean {
    return this.pendingTradeCount() !== 0;
  }

  ngOnInit(): void {
    if (!this.embedded) this.checkPreUploadBlockers();
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  onFileSelectedChange(selected: boolean): void {
    this.hasSelectedFile = selected;
  }

  onBrokerImportComplete(): void {
    this.uploadComplete.emit();
    if (!this.embedded) this.checkPreUploadBlockers();
  }

  private blockerRequest?: Subscription;
  checkPreUploadBlockers(): void {
    this.blockerRequest?.unsubscribe();
    const email = this.authService.getUserEmail();
    if (!email) return;
    this.pendingTradeCount.set(null);
    const sub = this.pendingTradeService.getOpenPendingCount(email).subscribe({
      next: (count) => {
        this.pendingTradeCount.set(count ?? 0);
      },
      error: () => {
        this.pendingTradeCount.set(null);
      },
    });
    this.blockerRequest = sub;
    this.subscriptions.add(sub);
  }
}
