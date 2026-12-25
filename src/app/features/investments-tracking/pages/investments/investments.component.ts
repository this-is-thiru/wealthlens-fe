import {
  ChangeDetectorRef,
  Component,
  ViewChild,
  inject,
  signal,
} from '@angular/core';
import { MessageService } from 'primeng/api';
import { UploadTransactionsComponent } from '../../components/upload-transactions/upload-transactions.component';
import { TempCorporateTabsComponent } from '../../components/temp-corporate-tabs/temp-corporate-tabs.component';
import { PortfolioStocksComponent } from '../../components/portfolio-stocks/portfolio-stocks.component';
import { PropertySalesPanelComponent } from '../../components/property-sales-panel/property-sales-panel.component';
import { HoldingsOpeningPanelComponent } from '../../components/holdings-opening-panel/holdings-opening-panel.component';
import { ExpansionPanelComponent } from '@shared/components/expansion-panel/expansion-panel.component';
import { RadioCardComponent } from '@shared/ui/radio-card/radio-card.component';
import { FooterComponent } from '@shared/components/footer/footer.component';
import { LucideIconsModule } from '@core/icons/lucide-icons.module';
import { AuthService } from '@services/auth.service';

import { ImportPeriodRequest } from '../../models/portfolio-workflows.model';

@Component({
  selector: 'app-investments',
  standalone: true,
  imports: [
    UploadTransactionsComponent,
    TempCorporateTabsComponent,
    PortfolioStocksComponent,
    PropertySalesPanelComponent,
    HoldingsOpeningPanelComponent,
    ExpansionPanelComponent,
    RadioCardComponent,
    FooterComponent,
    LucideIconsModule,
  ],
  templateUrl: './investments.component.html',
  styleUrls: ['./investments.component.css'],
  providers: [MessageService],
})
export class InvestmentsComponent {
  @ViewChild(UploadTransactionsComponent)
  uploadTransactions?: UploadTransactionsComponent;
  @ViewChild(TempCorporateTabsComponent)
  tempCorporateTabs?: TempCorporateTabsComponent;
  @ViewChild(PortfolioStocksComponent)
  portfolioStocks?: PortfolioStocksComponent;

  private readonly authService = inject(AuthService);
  private readonly cdr = inject(ChangeDetectorRef);

  userEmail = this.authService.getUserEmail() || '';
  readonly pendingCount = signal<number | null>(
    this.userEmail === AuthService.DEMO_EMAIL ? 0 : null,
  );

  // Returning users already have holdings, so keep the import panel collapsed by default
  uploadExpanded = true;
  importMode: 'tradebook' | 'openings' = 'tradebook';
  showCoverage = false;
  importPeriod: ImportPeriodRequest | null = null;
  private initialHoldingsChecked = false;

  setImportMode(mode: 'tradebook' | 'openings'): void {
    this.importMode = mode;
    this.cdr.markForCheck();
  }

  onImportRequested(period: ImportPeriodRequest): void {
    this.importPeriod = period;
    this.setImportMode('tradebook');
  }

  toggleCoverage(): void {
    this.showCoverage = !this.showCoverage;
    this.cdr.markForCheck();
  }

  onHoldingsLoaded(count: number): void {
    if (this.initialHoldingsChecked) return;
    this.initialHoldingsChecked = true;
    this.uploadExpanded = count === 0;
    this.cdr.markForCheck();
  }

  onUploadComplete(): void {
    this.tempCorporateTabs?.refresh();
    this.portfolioStocks?.refresh();
  }

  onCorporateActionApplied(): void {
    this.portfolioStocks?.refresh();
  }

  onOpeningsConfirmed(): void {
    this.portfolioStocks?.refresh();
    this.tempCorporateTabs?.refresh();
  }
}
