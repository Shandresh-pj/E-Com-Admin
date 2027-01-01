import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatChipsModule } from '@angular/material/chips';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';
import { forkJoin, Subscription } from 'rxjs';
import { AlertService } from 'src/app/Securities/Services/alert.service';
import { MatTable, TableColumn } from 'src/utils/mat-table/mat-table';
import {
  DthAdminChannel,
  DthAdminConnection,
  DthAdminCreateConnectionPayload,
  DthAdminCreateDealerPayload,
  DthAdminCreateTicketPayload,
  DthAdminDealer,
  DthAdminOverview,
  DthAdminPack,
  DthAdminPayment,
  DthAdminTicket,
  DthAdminTransaction,
  DthAdminUpdateDealerPayload,
  DthAdminUserOption,
  DthAdminWalletTransaction,
  DthDealerCustomerRecord,
  DthOperatorsResponse,
  DthProviderHealthResponse,
  DthRechargeStatusResponse,
  DthSubscriberChannelsResponse,
  DthSubscriberPackagesResponse,
  DthSubscriberTransactionsBundle,
  DthUniversalLookupResponse,
} from 'src/app/models/dth-admin.model';
import { DthAdminService } from 'src/app/services/dth-admin.service';

export type DthHubTab =
  | 'overview'
  | 'dealers'
  | 'connections'
  | 'transactions'
  | 'tickets'
  | 'catalog'
  | 'lookup';

@Component({
  selector: 'app-dth-hub',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatCardModule,
    MatButtonModule,
    MatCheckboxModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatTable,
    MatProgressBarModule,
    MatChipsModule,
    MatTooltipModule,
  ],
  templateUrl: './dth-hub.component.html',
  styleUrls: ['./dth-hub.component.scss'],
})
export class DthHubComponent implements OnInit, OnDestroy {
  activeTab: DthHubTab = 'overview';
  loading = false;

  // Shared helper data for admin forms
  dthUsers: DthAdminUserOption[] = [];

  // ── Overview ──────────────────────────────────────────────────────────────
  overview: DthAdminOverview | null = null;

  // ── Dealers ───────────────────────────────────────────────────────────────
  dealers: DthAdminDealer[] = [];
  dealerSearch = '';
  editingDealerId: number | null = null;
  commissionDraftPct = 2.5;
  showCreateDealerForm = false;
  newDealerForm: DthAdminCreateDealerPayload = this.blankDealerForm();
  editingDealerProfile: DthAdminDealer | null = null;
  editDealerForm: DthAdminUpdateDealerPayload = {};
  adjustingDealer: DthAdminDealer | null = null;
  walletAdjustAmount = 0;
  walletAdjustReason = '';
  ledgerDealer: DthAdminDealer | null = null;
  walletLedger: DthAdminWalletTransaction[] = [];
  readonly dealerColumns = [
    'dealerId',
    'shop',
    'owner',
    'status',
    'wallet',
    'commission',
    'today',
    'actions',
  ];

  // Shared app-mat-table column definitions
  readonly dealerTableColumns: TableColumn[] = [
    { columnDef: 'dealerId', header: 'Dealer ID', type: 'custom' },
    { columnDef: 'shopName', header: 'Shop / Agency' },
    { columnDef: 'ownerName', header: 'Owner', type: 'custom' },
    { columnDef: 'statusText', header: 'Status', type: 'badge' },
    { columnDef: 'walletBalance', header: 'Wallet Balance', type: 'currency' },
    { columnDef: 'commissionRate', header: 'Commission %', type: 'custom' },
    { columnDef: 'todayVolume', header: 'Today', type: 'custom' },
  ];

  // ── Connections ───────────────────────────────────────────────────────────
  connections: DthAdminConnection[] = [];
  connectionSearch = '';
  connectionOperator = 'all';
  showConnectionForm = false;
  editingConnectionDbId: number | null = null;
  connectionForm: DthAdminCreateConnectionPayload = this.blankConnectionForm();
  readonly connectionColumns = [
    'subscriber',
    'operator',
    'owner',
    'status',
    'balance',
    'pack',
    'signal',
    'actions',
  ];

  readonly connectionTableColumns: TableColumn[] = [
    { columnDef: 'nickname', header: 'Connection / ID', type: 'custom' },
    { columnDef: 'operatorName', header: 'Operator' },
    { columnDef: 'ownerName', header: 'Owner', type: 'custom' },
    { columnDef: 'boxStatus', header: 'Status', type: 'badge' },
    { columnDef: 'balance', header: 'Balance', type: 'currency' },
    { columnDef: 'activePackId', header: 'Active Pack', type: 'custom' },
    { columnDef: 'signalDisplay', header: 'Signal' },
  ];

  // ── Transactions & Payments ───────────────────────────────────────────────
  txView: 'transactions' | 'payments' = 'transactions';
  transactions: DthAdminTransaction[] = [];
  txSearch = '';
  txType = 'all';
  txOperator = 'all';
  payments: DthAdminPayment[] = [];
  paymentStatusFilter = 'all';
  readonly txColumns = [
    'ref',
    'subscriber',
    'type',
    'amount',
    'commission',
    'method',
    'status',
    'date',
    'actions',
  ];
  readonly paymentColumns = [
    'ref',
    'user',
    'purpose',
    'amount',
    'method',
    'razorpay',
    'status',
    'date',
  ];

  readonly txTableColumns: TableColumn[] = [
    { columnDef: 'referenceId', header: 'Reference', type: 'custom' },
    { columnDef: 'connectionName', header: 'Subscriber', type: 'custom' },
    { columnDef: 'type', header: 'Type' },
    { columnDef: 'amount', header: 'Amount', type: 'currency' },
    { columnDef: 'commissionDisplay', header: 'Commission' },
    { columnDef: 'paymentMethod', header: 'Method' },
    { columnDef: 'status', header: 'Status', type: 'badge' },
    { columnDef: 'createdAt', header: 'Date', type: 'date', format: 'medium' },
  ];

  readonly paymentTableColumns: TableColumn[] = [
    { columnDef: 'referenceId', header: 'Reference', type: 'custom' },
    { columnDef: 'userName', header: 'User', type: 'custom' },
    { columnDef: 'purpose', header: 'Purpose' },
    { columnDef: 'amount', header: 'Amount', type: 'currency' },
    { columnDef: 'method', header: 'Method' },
    { columnDef: 'razorpayOrderId', header: 'Gateway IDs', type: 'custom' },
    { columnDef: 'status', header: 'Status', type: 'badge' },
    { columnDef: 'createdAt', header: 'Date', type: 'date', format: 'medium' },
  ];

  // ── Tickets ───────────────────────────────────────────────────────────────
  tickets: DthAdminTicket[] = [];
  ticketStatusFilter = 'all';
  showTicketForm = false;
  editingTicketCode: string | null = null;
  ticketForm: DthAdminCreateTicketPayload = this.blankTicketForm();
  readonly ticketColumns = ['code', 'subscriber', 'category', 'description', 'eta', 'status', 'actions'];

  readonly ticketTableColumns: TableColumn[] = [
    { columnDef: 'id', header: 'Ticket', type: 'custom' },
    { columnDef: 'userName', header: 'Subscriber', type: 'custom' },
    { columnDef: 'category', header: 'Category' },
    { columnDef: 'description', header: 'Description', type: 'custom' },
    { columnDef: 'etaDisplay', header: 'ETA / Note' },
    { columnDef: 'status', header: 'Status', type: 'badge' },
  ];

  // ── Catalog (Packs & Channels) ────────────────────────────────────────────
  catalogView: 'packs' | 'channels' = 'packs';
  packs: DthAdminPack[] = [];
  channels: DthAdminChannel[] = [];
  editingPackId: number | null = null;
  packForm: DthAdminPack = this.blankPack();
  packHighlightsText = '';
  editingChannelId: number | null = null;
  channelForm: DthAdminChannel = this.blankChannel();

  // ── Real-Time Lookup & Diagnostics (Universal APIs) ───────────────────────
  operatorsInfo: DthOperatorsResponse | null = null;
  providerHealth: DthProviderHealthResponse | null = null;
  lookupSubscriberId = '';
  lookupOperatorId = 'auto';
  lookupForceRefresh = false;
  lookupResult: DthUniversalLookupResponse | null = null;
  lookupErrorMessage = '';
  lookupErrorCode = '';
  lookupErrorRetryable = false;
  lookupMissingEnvVars: string[] = [];
  subscriberPackages: DthSubscriberPackagesResponse | null = null;
  subscriberChannels: DthSubscriberChannelsResponse | null = null;
  subscriberTxBundle: DthSubscriberTransactionsBundle | null = null;
  lookupPlanSearch = '';
  lookupPlanLanguage = 'all';
  recentSavedTab: 'recent' | 'saved' = 'recent';
  dealerCustomersList: DthDealerCustomerRecord[] = [];
  dealerCustomersSearch = '';
  statusCheckInput = '';
  txDetailResult: DthAdminTransaction | null = null;
  rechargeStatusResult: DthRechargeStatusResponse | null = null;

  readonly operators = [
    { id: 'all', name: 'All Operators' },
    { id: 'tataplay', name: 'Tata Play' },
    { id: 'airtel', name: 'Airtel DTH' },
    { id: 'dishtv', name: 'Dish TV' },
    { id: 'd2h', name: 'd2h' },
    { id: 'sundirect', name: 'Sun Direct' },
  ];

  readonly selectableOperators = this.operators.filter((o) => o.id !== 'all');
  readonly boxStatuses: Array<'Active' | 'Low Balance' | 'Suspended'> = [
    'Active',
    'Low Balance',
    'Suspended',
  ];
  readonly ticketStatuses: Array<'Open' | 'In Progress' | 'Resolved'> = [
    'Open',
    'In Progress',
    'Resolved',
  ];

  private sub = new Subscription();

  constructor(
    private dthAdmin: DthAdminService,
    private route: ActivatedRoute,
    private alert: AlertService
  ) {}

  ngOnInit(): void {
    this.sub.add(
      this.route.data.subscribe((d) => {
        const tab = d['tab'] as DthHubTab | undefined;
        if (tab) this.activeTab = tab;
      })
    );
    this.loadCurrentTab();
  }

  ngOnDestroy(): void {
    this.sub.unsubscribe();
  }

  switchTab(tab: DthHubTab): void {
    this.activeTab = tab;
    this.loadCurrentTab();
  }

  refreshAll(): void {
    this.loadCurrentTab();
  }

  private loadCurrentTab(): void {
    switch (this.activeTab) {
      case 'overview':
        this.loadOverview();
        break;
      case 'dealers':
        this.loadDealers();
        break;
      case 'connections':
        this.loadConnections();
        this.loadUsersAndCatalogIfNeeded();
        break;
      case 'transactions':
        if (this.txView === 'transactions') this.loadTransactions();
        else this.loadPayments();
        break;
      case 'tickets':
        this.loadTickets();
        this.loadUsersAndCatalogIfNeeded();
        if (this.connections.length === 0) {
          this.dthAdmin.getConnections('', 'all').subscribe({
            next: (res) => (this.connections = res.data || []),
            error: () => {},
          });
        }
        break;
      case 'catalog':
        this.loadCatalog();
        break;
      case 'lookup':
        this.loadOperatorsInfo();
        break;
    }
  }

  private loadUsersAndCatalogIfNeeded(): void {
    if (this.dthUsers.length === 0) {
      this.dthAdmin.getUsers().subscribe({
        next: (res) => (this.dthUsers = res.data || []),
        error: () => {},
      });
    }
    if (this.packs.length === 0) {
      this.dthAdmin.getPacks().subscribe({
        next: (res) => (this.packs = res.data || []),
        error: () => {},
      });
    }
  }

  private notify(msg: string, isError = false): void {
    if (isError) {
      this.alert.error(msg);
    } else {
      this.alert.success(msg);
    }
  }

  // ── Overview ──────────────────────────────────────────────────────────────
  loadOverview(): void {
    this.loading = true;
    this.dthAdmin.getOverview().subscribe({
      next: (res) => {
        this.overview = res.data;
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.notify(err?.error?.message || 'Failed to load DTH overview.', true);
      },
    });
  }

  // ── Dealers CRUD ──────────────────────────────────────────────────────────
  loadDealers(): void {
    this.loading = true;
    this.dthAdmin.getDealers(this.dealerSearch).subscribe({
      next: (res) => {
        this.dealers = (res.data || []).map((d) => ({
          ...d,
          statusText: d.isActive ? 'Active' : 'Inactive',
        })) as any;
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.notify(err?.error?.message || 'Failed to load dealers.', true);
      },
    });
  }

  private blankDealerForm(): DthAdminCreateDealerPayload {
    return {
      name: '',
      email: '',
      password: '',
      mobilenumber: '',
      shopName: '',
      address: '',
      commissionRate: 0.025,
      initialWalletBalance: 0,
    };
  }

  toggleCreateDealer(): void {
    this.showCreateDealerForm = !this.showCreateDealerForm;
    this.editingDealerProfile = null;
    this.adjustingDealer = null;
    this.ledgerDealer = null;
    if (this.showCreateDealerForm) {
      this.newDealerForm = this.blankDealerForm();
    }
  }

  submitCreateDealer(): void {
    if (
      !this.newDealerForm.name.trim() ||
      !this.newDealerForm.email.trim() ||
      !this.newDealerForm.password.trim() ||
      !this.newDealerForm.shopName.trim()
    ) {
      this.notify('Name, email, password, and shop name are required.', true);
      return;
    }
    this.loading = true;
    this.dthAdmin
      .createDealer({
        ...this.newDealerForm,
        commissionRate: Number(this.newDealerForm.commissionRate || 0),
        initialWalletBalance: Number(this.newDealerForm.initialWalletBalance || 0),
      })
      .subscribe({
        next: () => {
          this.notify('DTH dealer created.');
          this.showCreateDealerForm = false;
          this.newDealerForm = this.blankDealerForm();
          this.loadDealers();
        },
        error: (err) => {
          console.error('[Verify Customer] Error:', err?.error || err);
          this.loading = false;
          this.notify(err?.error?.message || 'Failed to create dealer.', true);
        },
      });
  }

  openEditDealer(dealer: DthAdminDealer): void {
    this.editingDealerProfile = dealer;
    this.showCreateDealerForm = false;
    this.adjustingDealer = null;
    this.ledgerDealer = null;
    this.editDealerForm = {
      shopName: dealer.shopName,
      ownerName: dealer.ownerName,
      mobilenumber: dealer.mobilenumber || '',
      commissionRate: dealer.commissionRate,
      isActive: dealer.isActive,
    };
  }

  submitEditDealer(): void {
    if (!this.editingDealerProfile) return;
    this.loading = true;
    this.dthAdmin
      .updateDealer(this.editingDealerProfile.id, {
        ...this.editDealerForm,
        commissionRate: Number(this.editDealerForm.commissionRate),
      })
      .subscribe({
        next: () => {
          this.notify('Dealer profile updated.');
          this.editingDealerProfile = null;
          this.loadDealers();
        },
        error: (err) => {
          console.error('[Verify Customer] Error:', err?.error || err);
          this.loading = false;
          this.notify(err?.error?.message || 'Failed to update dealer.', true);
        },
      });
  }

  startEditCommission(dealer: DthAdminDealer): void {
    this.editingDealerId = dealer.id;
    this.commissionDraftPct = Math.round(dealer.commissionRate * 10000) / 100;
  }

  saveCommission(dealer: DthAdminDealer): void {
    const rate = Number(this.commissionDraftPct) / 100;
    if (!Number.isFinite(rate) || rate < 0 || rate > 0.25) {
      this.notify('Commission must be between 0% and 25%.', true);
      return;
    }
    this.dthAdmin.updateDealerCommission(dealer.id, rate).subscribe({
      next: () => {
        this.notify(`Updated commission for ${dealer.shopName}.`);
        this.editingDealerId = null;
        this.loadDealers();
      },
      error: (err) => this.notify(err?.error?.message || 'Commission update failed.', true),
    });
  }

  openWalletAdjust(dealer: DthAdminDealer): void {
    this.adjustingDealer = dealer;
    this.editingDealerProfile = null;
    this.showCreateDealerForm = false;
    this.ledgerDealer = null;
    this.walletAdjustAmount = 0;
    this.walletAdjustReason = '';
  }

  submitWalletAdjust(): void {
    if (!this.adjustingDealer) return;
    if (!this.walletAdjustAmount || !this.walletAdjustReason.trim()) {
      this.notify('Enter a non-zero amount and audit reason.', true);
      return;
    }
    this.dthAdmin
      .adjustDealerWallet(
        this.adjustingDealer.id,
        Number(this.walletAdjustAmount),
        this.walletAdjustReason.trim()
      )
      .subscribe({
        next: (res) => {
          this.notify(`Wallet updated (${res.data.referenceId}).`);
          this.adjustingDealer = null;
          this.loadDealers();
        },
        error: (err) => this.notify(err?.error?.message || 'Wallet adjustment failed.', true),
      });
  }

  openWalletLedger(dealer: DthAdminDealer): void {
    this.ledgerDealer = dealer;
    this.editingDealerProfile = null;
    this.showCreateDealerForm = false;
    this.adjustingDealer = null;
    this.walletLedger = [];
    this.loading = true;
    this.dthAdmin.getDealerWalletTransactions(dealer.id).subscribe({
      next: (res) => {
        this.walletLedger = res.data || [];
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.notify(err?.error?.message || 'Failed to load wallet ledger.', true);
      },
    });
  }

  deleteDealer(dealer: DthAdminDealer): void {
    this.alert
      .deleteConfirm(
        `Remove dealer "${dealer.shopName}" (${dealer.dealerId}) and deactivate account?`,
        'Delete DTH Dealer?'
      )
      .then((res) => {
        if (!res.isConfirmed) return;
        this.dthAdmin.deleteDealer(dealer.id).subscribe({
          next: () => {
            this.notify(`Dealer ${dealer.shopName} removed and deactivated.`);
            if (this.ledgerDealer?.id === dealer.id) this.ledgerDealer = null;
            if (this.editingDealerProfile?.id === dealer.id) this.editingDealerProfile = null;
            this.loadDealers();
          },
          error: (err) => this.notify(err?.error?.message || 'Failed to remove dealer.', true),
        });
      });
  }

  // ── Connections CRUD ──────────────────────────────────────────────────────
  loadConnections(): void {
    this.loading = true;
    this.dthAdmin.getConnections(this.connectionSearch, this.connectionOperator).subscribe({
      next: (res) => {
        this.connections = (res.data || []).map((c) => ({
          ...c,
          operatorName: this.operatorLabel(c.operatorId),
          signalDisplay: `${c.signalQuality}%`,
        })) as any;
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.notify(err?.error?.message || 'Failed to load connections.', true);
      },
    });
  }

  private blankConnectionForm(): DthAdminCreateConnectionPayload {
    return {
      userId: 0,
      nickname: '',
      operatorId: 'tataplay',
      subscriberId: '',
      activePackId: '',
      balance: 0,
      monthlyBurn: 365,
      boxStatus: 'Active',
      signalQuality: 90,
      autoPay: false,
    };
  }

  openCreateConnection(): void {
    this.editingConnectionDbId = null;
    this.connectionForm = this.blankConnectionForm();
    if (this.dthUsers.length > 0) this.connectionForm.userId = this.dthUsers[0].id;
    if (this.packs.length > 0) this.connectionForm.activePackId = this.packs[0].code;
    this.showConnectionForm = true;
  }

  openEditConnection(c: DthAdminConnection): void {
    this.editingConnectionDbId = c.dbId;
    this.connectionForm = {
      userId: 0,
      nickname: c.nickname,
      operatorId: c.operatorId,
      subscriberId: c.subscriberId,
      activePackId: c.activePackId,
      balance: c.balance,
      monthlyBurn: c.monthlyBurn,
      boxStatus: c.boxStatus,
      signalQuality: c.signalQuality,
      validUntil: c.validUntil,
      autoPay: c.autoPay,
    };
    this.showConnectionForm = true;
  }

  closeConnectionForm(): void {
    this.showConnectionForm = false;
    this.editingConnectionDbId = null;
  }

  submitConnectionForm(): void {
    if (!this.connectionForm.nickname.trim() || !this.connectionForm.subscriberId.trim()) {
      this.notify('Nickname and subscriber ID are required.', true);
      return;
    }
    if (!this.editingConnectionDbId && !this.connectionForm.userId) {
      this.notify('Select an owner user.', true);
      return;
    }
    this.loading = true;
    const req$ = this.editingConnectionDbId
      ? this.dthAdmin.updateConnection(this.editingConnectionDbId, {
          nickname: this.connectionForm.nickname.trim(),
          operatorId: this.connectionForm.operatorId,
          subscriberId: this.connectionForm.subscriberId.trim(),
          activePackId: this.connectionForm.activePackId || undefined,
          balance: Number(this.connectionForm.balance || 0),
          monthlyBurn: Number(this.connectionForm.monthlyBurn || 0),
          boxStatus: this.connectionForm.boxStatus,
          signalQuality: Number(this.connectionForm.signalQuality || 0),
          validUntil: this.connectionForm.validUntil || undefined,
          autoPay: Boolean(this.connectionForm.autoPay),
        })
      : this.dthAdmin.createConnection({
          ...this.connectionForm,
          userId: Number(this.connectionForm.userId),
          balance: Number(this.connectionForm.balance || 0),
          monthlyBurn: Number(this.connectionForm.monthlyBurn || 0),
          signalQuality: Number(this.connectionForm.signalQuality || 0),
        });

    req$.subscribe({
      next: () => {
        this.notify(this.editingConnectionDbId ? 'Connection updated.' : 'Connection created.');
        this.closeConnectionForm();
        this.loadConnections();
      },
      error: (err) => {
        this.loading = false;
        this.notify(err?.error?.message || 'Failed to save connection.', true);
      },
    });
  }

  refreshSignal(c: DthAdminConnection): void {
    this.dthAdmin.refreshConnectionSignal(c.dbId).subscribe({
      next: (res) => {
        this.notify(res.data?.message || 'Signal refreshed.');
        this.loadConnections();
      },
      error: (err) => this.notify(err?.error?.message || 'Signal refresh failed.', true),
    });
  }

  deleteConnection(c: DthAdminConnection): void {
    this.alert
      .deleteConfirm(
        `Delete connection "${c.nickname}" (${c.subscriberId})?`,
        'Delete DTH Connection?'
      )
      .then((res) => {
        if (!res.isConfirmed) return;
        this.dthAdmin.deleteConnection(c.dbId).subscribe({
          next: () => {
            this.notify('Connection deleted.');
            this.loadConnections();
          },
          error: (err) => this.notify(err?.error?.message || 'Failed to delete connection.', true),
        });
      });
  }

  // ── Transactions & Payments CRUD ──────────────────────────────────────────
  switchTxView(view: 'transactions' | 'payments'): void {
    this.txView = view;
    if (view === 'transactions') this.loadTransactions();
    else this.loadPayments();
  }

  loadTransactions(): void {
    this.loading = true;
    this.dthAdmin
      .getTransactions({
        search: this.txSearch,
        type: this.txType,
        operatorId: this.txOperator,
      })
      .subscribe({
        next: (res) => {
          this.transactions = (res.data || []).map((t) => ({
            ...t,
            commissionDisplay: t.commission ? `₹${Number(t.commission).toFixed(2)}` : '—',
          })) as any;
          this.loading = false;
        },
        error: (err) => {
          console.error('[Verify Customer] Error:', err?.error || err);
          this.loading = false;
          this.notify(err?.error?.message || 'Failed to load transactions.', true);
        },
      });
  }

  updateTxStatus(t: DthAdminTransaction, status: 'Success' | 'Pending' | 'Failed'): void {
    this.dthAdmin.updateTransactionStatus(Number(t.id), status).subscribe({
      next: () => {
        this.notify(`Transaction ${t.referenceId} marked ${status}.`);
        this.loadTransactions();
      },
      error: (err) => this.notify(err?.error?.message || 'Failed to update transaction.', true),
    });
  }

  deleteTransaction(t: DthAdminTransaction): void {
    this.alert
      .deleteConfirm(`Delete transaction ${t.referenceId}?`, 'Delete Transaction?')
      .then((res) => {
        if (!res.isConfirmed) return;
        this.dthAdmin.deleteTransaction(Number(t.id)).subscribe({
          next: () => {
            this.notify('Transaction deleted.');
            this.loadTransactions();
          },
          error: (err) => this.notify(err?.error?.message || 'Failed to delete transaction.', true),
        });
      });
  }

  loadPayments(): void {
    this.loading = true;
    this.dthAdmin.getPayments(this.paymentStatusFilter).subscribe({
      next: (res) => {
        this.payments = res.data || [];
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.notify(err?.error?.message || 'Failed to load payments.', true);
      },
    });
  }

  // ── Tickets CRUD ──────────────────────────────────────────────────────────
  loadTickets(): void {
    this.loading = true;
    this.dthAdmin.getTickets(this.ticketStatusFilter).subscribe({
      next: (res) => {
        this.tickets = (res.data || []).map((tk) => ({
          ...tk,
          etaDisplay: tk.etaText || '—',
        })) as any;
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.notify(err?.error?.message || 'Failed to load tickets.', true);
      },
    });
  }

  private blankTicketForm(): DthAdminCreateTicketPayload {
    return {
      userId: 0,
      connectionId: undefined,
      category: 'No Signal',
      description: '',
      status: 'Open',
      etaText: '',
    };
  }

  openCreateTicket(): void {
    this.editingTicketCode = null;
    this.ticketForm = this.blankTicketForm();
    if (this.dthUsers.length > 0) this.ticketForm.userId = this.dthUsers[0].id;
    this.showTicketForm = true;
  }

  openEditTicket(tk: DthAdminTicket): void {
    this.editingTicketCode = tk.id;
    this.ticketForm = {
      userId: 0,
      connectionId: undefined,
      category: tk.category,
      description: tk.description,
      status: tk.status,
      etaText: tk.etaText || '',
    };
    this.showTicketForm = true;
  }

  closeTicketForm(): void {
    this.showTicketForm = false;
    this.editingTicketCode = null;
  }

  submitTicketForm(): void {
    if (!this.ticketForm.category.trim() || this.ticketForm.description.trim().length < 6) {
      this.notify('Category and description (min 6 chars) are required.', true);
      return;
    }
    if (!this.editingTicketCode && !this.ticketForm.userId) {
      this.notify('Select a user for the ticket.', true);
      return;
    }
    this.loading = true;
    const req$ = this.editingTicketCode
      ? this.dthAdmin.updateTicket(this.editingTicketCode, {
          category: this.ticketForm.category.trim(),
          description: this.ticketForm.description.trim(),
          status: this.ticketForm.status,
          etaText: this.ticketForm.etaText?.trim(),
        })
      : this.dthAdmin.createTicket({
          userId: Number(this.ticketForm.userId),
          connectionId: this.ticketForm.connectionId ? Number(this.ticketForm.connectionId) : undefined,
          category: this.ticketForm.category.trim(),
          description: this.ticketForm.description.trim(),
          status: this.ticketForm.status,
          etaText: this.ticketForm.etaText?.trim() || undefined,
        });

    req$.subscribe({
      next: () => {
        this.notify(this.editingTicketCode ? 'Ticket updated.' : 'Ticket created.');
        this.closeTicketForm();
        this.loadTickets();
      },
      error: (err) => {
        this.loading = false;
        this.notify(err?.error?.message || 'Failed to save ticket.', true);
      },
    });
  }

  setTicketStatus(ticket: DthAdminTicket, status: 'Open' | 'In Progress' | 'Resolved'): void {
    this.dthAdmin.updateTicketStatus(ticket.id, status, ticket.etaText).subscribe({
      next: () => {
        this.notify(`Ticket ${ticket.id} marked ${status}.`);
        this.loadTickets();
      },
      error: (err) => this.notify(err?.error?.message || 'Failed to update ticket.', true),
    });
  }

  deleteTicket(ticket: DthAdminTicket): void {
    this.alert
      .deleteConfirm(`Delete support ticket ${ticket.id}?`, 'Delete Ticket?')
      .then((res) => {
        if (!res.isConfirmed) return;
        this.dthAdmin.deleteTicket(ticket.id).subscribe({
          next: () => {
            this.notify('Ticket deleted.');
            this.loadTickets();
          },
          error: (err) => this.notify(err?.error?.message || 'Failed to delete ticket.', true),
        });
      });
  }

  // ── Catalog CRUD ──────────────────────────────────────────────────────────
  loadCatalog(): void {
    this.loading = true;
    forkJoin({
      packs: this.dthAdmin.getPacks(),
      channels: this.dthAdmin.getChannels(),
    }).subscribe({
      next: ({ packs, channels }) => {
        this.packs = packs.data || [];
        this.channels = channels.data || [];
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.notify(err?.error?.message || 'Failed to load catalog.', true);
      },
    });
  }

  private blankPack(): DthAdminPack {
    return {
      code: '',
      name: '',
      description: '',
      monthlyPrice: 199,
      channelCount: 60,
      hdCount: 15,
      language: 'Hindi',
      tag: '',
      badgeColor: '#2563EB',
      highlights: [],
      includedChannelIds: [],
      isActive: true,
    };
  }

  editPack(p: DthAdminPack): void {
    this.editingPackId = p.id || null;
    this.packForm = {
      ...p,
      highlights: [...(p.highlights || [])],
      includedChannelIds: [...(p.includedChannelIds || [])],
    };
    this.packHighlightsText = (p.highlights || []).join(', ');
  }

  resetPackForm(): void {
    this.editingPackId = null;
    this.packForm = this.blankPack();
    this.packHighlightsText = '';
  }

  savePack(): void {
    if (!this.packForm.code.trim() || !this.packForm.name.trim() || !this.packForm.description.trim()) {
      this.notify('Pack code, name, and description are required.', true);
      return;
    }
    const payload: DthAdminPack = {
      ...this.packForm,
      code: this.packForm.code.trim(),
      name: this.packForm.name.trim(),
      description: this.packForm.description.trim(),
      monthlyPrice: Number(this.packForm.monthlyPrice),
      channelCount: Number(this.packForm.channelCount),
      hdCount: Number(this.packForm.hdCount),
      tag: this.packForm.tag?.trim() || null,
      highlights: this.packHighlightsText
        .split(',')
        .map((h) => h.trim())
        .filter(Boolean),
    };
    const req$ = this.editingPackId
      ? this.dthAdmin.updatePack(this.editingPackId, payload)
      : this.dthAdmin.createPack(payload);
    req$.subscribe({
      next: () => {
        this.notify(this.editingPackId ? 'Pack updated.' : 'Pack created.');
        this.resetPackForm();
        this.loadCatalog();
      },
      error: (err) => this.notify(err?.error?.message || 'Failed to save pack.', true),
    });
  }

  togglePack(p: DthAdminPack): void {
    if (!p.id) return;
    this.dthAdmin.togglePack(p.id).subscribe({
      next: () => {
        this.notify(`Updated status for ${p.name}.`);
        this.loadCatalog();
      },
      error: (err) => this.notify(err?.error?.message || 'Failed to toggle pack.', true),
    });
  }

  deletePack(p: DthAdminPack): void {
    if (!p.id) return;
    this.alert
      .deleteConfirm(`Delete combo pack "${p.name}" (${p.code})?`, 'Delete Combo Pack?')
      .then((res) => {
        if (!res.isConfirmed || !p.id) return;
        this.dthAdmin.deletePack(p.id).subscribe({
          next: () => {
            this.notify('Pack deleted.');
            if (this.editingPackId === p.id) this.resetPackForm();
            this.loadCatalog();
          },
          error: (err) => this.notify(err?.error?.message || 'Failed to delete pack.', true),
        });
      });
  }

  private blankChannel(): DthAdminChannel {
    return {
      code: '',
      name: '',
      channelNumber: 100,
      category: 'Entertainment',
      language: 'Hindi',
      isHD: true,
      price: 19,
      shortCode: 'CH',
      color: '#2563EB',
      isActive: true,
    };
  }

  editChannel(c: DthAdminChannel): void {
    this.editingChannelId = c.id || null;
    this.channelForm = { ...c };
  }

  resetChannelForm(): void {
    this.editingChannelId = null;
    this.channelForm = this.blankChannel();
  }

  saveChannel(): void {
    if (!this.channelForm.code.trim() || !this.channelForm.name.trim()) {
      this.notify('Channel code and name are required.', true);
      return;
    }
    const payload: DthAdminChannel = {
      ...this.channelForm,
      code: this.channelForm.code.trim(),
      name: this.channelForm.name.trim(),
      channelNumber: Number(this.channelForm.channelNumber),
      price: Number(this.channelForm.price),
      shortCode: this.channelForm.shortCode.trim().toUpperCase(),
    };
    const req$ = this.editingChannelId
      ? this.dthAdmin.updateChannel(this.editingChannelId, payload)
      : this.dthAdmin.createChannel(payload);
    req$.subscribe({
      next: () => {
        this.notify(this.editingChannelId ? 'Channel updated.' : 'Channel created.');
        this.resetChannelForm();
        this.loadCatalog();
      },
      error: (err) => this.notify(err?.error?.message || 'Failed to save channel.', true),
    });
  }

  toggleChannel(c: DthAdminChannel): void {
    if (!c.id) return;
    this.dthAdmin.toggleChannel(c.id).subscribe({
      next: () => {
        this.notify(`Updated status for ${c.name}.`);
        this.loadCatalog();
      },
      error: (err) => this.notify(err?.error?.message || 'Failed to toggle channel.', true),
    });
  }

  deleteChannel(c: DthAdminChannel): void {
    if (!c.id) return;
    this.alert
      .deleteConfirm(`Delete channel "${c.name}" (${c.code})?`, 'Delete Channel?')
      .then((res) => {
        if (!res.isConfirmed || !c.id) return;
        this.dthAdmin.deleteChannel(c.id).subscribe({
          next: () => {
            this.notify('Channel deleted.');
            if (this.editingChannelId === c.id) this.resetChannelForm();
            this.loadCatalog();
          },
          error: (err) => this.notify(err?.error?.message || 'Failed to delete channel.', true),
        });
      });
  }

  operatorLabel(id: string): string {
    return this.operators.find((o) => o.id === id)?.name || id;
  }

  statusClass(status: string): string {
    const s = String(status || '').toLowerCase();
    if (s === 'active' || s === 'success' || s === 'resolved' || s === 'verified') return 'badge-success';
    if (s === 'low balance' || s === 'pending' || s === 'in progress' || s === 'created') return 'badge-warn';
    if (s === 'open') return 'badge-info';
    return 'badge-danger';
  }

  // ── Real-Time Lookup & Diagnostics ────────────────────────────────────────
  get filteredLookupPlans() {
    const base = this.lookupResult?.availablePlans || [];
    const q = this.lookupPlanSearch.trim().toLowerCase();
    return base.filter((p) => {
      if (this.lookupPlanLanguage !== 'all' && (p.language || '').toLowerCase() !== this.lookupPlanLanguage.toLowerCase()) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q) ||
        (p.language || '').toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q)
      );
    });
  }

  get lookupPlanLanguages(): string[] {
    const set = new Set<string>();
    (this.lookupResult?.availablePlans || []).forEach((p) => {
      if (p.language) set.add(p.language);
    });
    return Array.from(set);
  }

  get filteredDealerDirectory(): DthDealerCustomerRecord[] {
    const base =
      this.recentSavedTab === 'saved'
        ? this.dealerCustomersList.filter((c) => c.isSaved)
        : this.dealerCustomersList;
    const q = this.dealerCustomersSearch.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (c) =>
        (c.customerName || '').toLowerCase().includes(q) ||
        (c.subscriberId || '').includes(q) ||
        (c.operatorId || '').toLowerCase().includes(q) ||
        (c.city || '').toLowerCase().includes(q)
    );
  }

  get savedCustomerCount(): number {
    return this.dealerCustomersList.filter((c) => c.isSaved).length;
  }

  isCustomerSaved(subscriberId: string, operatorId?: string | null): boolean {
    if (!operatorId) return false;
    return Boolean(
      this.dealerCustomersList.find(
        (c) => c.subscriberId === subscriberId && c.operatorId === operatorId
      )?.isSaved
    );
  }

  loadOperatorsInfo(): void {
    this.loading = true;
    forkJoin({
      ops: this.dthAdmin.getOperators(),
      health: this.dthAdmin.getProviderHealth(),
    }).subscribe({
      next: ({ ops, health }) => {
        this.operatorsInfo = ops.data;
        this.providerHealth = health.data;
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.notify(err?.error?.message || 'Failed to load DTH operators & provider health.', true);
      },
    });
    this.loadDealerCustomers();
  }

  loadDealerCustomers(): void {
    this.dthAdmin.getDealerCustomers().subscribe({
      next: (res) => {
        this.dealerCustomersList = res.data || [];
      },
      error: () => {
        this.dealerCustomersList = [];
      },
    });
  }

  toggleSaveLookupCustomer(subscriberId: string, operatorId: string | null): void {
    if (!operatorId) return;
    this.dthAdmin.toggleSaveDealerCustomer({ subscriberId, operatorId }).subscribe({
      next: (res) => {
        const updated = res.data;
        const idx = this.dealerCustomersList.findIndex(
          (c) => c.subscriberId === updated.subscriberId && c.operatorId === updated.operatorId
        );
        if (idx >= 0) {
          this.dealerCustomersList[idx] = updated;
        } else {
          this.dealerCustomersList = [updated, ...this.dealerCustomersList];
        }
        this.notify(updated.isSaved ? 'Customer saved.' : 'Customer removed from saved.');
      },
      error: (err) => this.notify(err?.error?.message || 'Failed to update saved customer.', true),
    });
  }

  selectDirectoryCustomer(cust: DthDealerCustomerRecord): void {
    this.lookupSubscriberId = cust.subscriberId;
    this.lookupOperatorId = cust.operatorId;
    this.lookupResult = null;
    this.lookupErrorMessage = '';
    this.lookupErrorCode = '';
    this.subscriberPackages = null;
    this.subscriberChannels = null;
    this.subscriberTxBundle = null;
    this.runUniversalLookup();
  }

  private validateLookupInput(): string | null {
    const subId = this.lookupSubscriberId.replace(/\D/g, '');
    const opSpec = this.operatorsInfo?.operators?.find((o) => o.id === this.lookupOperatorId);
    if (this.lookupOperatorId !== 'auto' && opSpec?.minLength && opSpec?.maxLength) {
      if (subId.length < opSpec.minLength || subId.length > opSpec.maxLength) {
        const expected =
          opSpec.minLength === opSpec.maxLength
            ? `${opSpec.minLength} digits`
            : `${opSpec.minLength} to ${opSpec.maxLength} digits`;
        this.lookupErrorCode = 'INVALID_SUBSCRIBER';
        this.lookupErrorRetryable = false;
        this.lookupErrorMessage = `Enter a valid ${opSpec.name} ${opSpec.subscriberIdLabel || 'Subscriber ID'} (${expected}).`;
        this.notify(this.lookupErrorMessage, true);
        return null;
      }
    } else if (subId.length < 9 || subId.length > 11) {
      this.lookupErrorCode = 'INVALID_SUBSCRIBER';
      this.lookupErrorRetryable = false;
      this.lookupErrorMessage = 'Enter a valid 9 to 11 digit subscriber / VC / Smart Card number.';
      this.notify(this.lookupErrorMessage, true);
      return null;
    }
    return subId;
  }

  runUniversalLookup(forceRefreshOverride?: boolean): void {
    const subId = this.validateLookupInput();
    if (!subId) return;
    this.lookupSubscriberId = subId;
    this.lookupErrorMessage = '';
    this.lookupErrorCode = '';
    this.lookupErrorRetryable = false;
    this.lookupMissingEnvVars = [];
    this.loading = true;
    console.log('[Verify Customer] Request:', {
      subscriberId: subId,
      operatorId: this.lookupOperatorId,
      forceRefresh: forceRefreshOverride ?? this.lookupForceRefresh,
    });
    this.dthAdmin
      .universalLookup({
        subscriberId: subId,
        operatorId: this.lookupOperatorId,
        forceRefresh: forceRefreshOverride ?? this.lookupForceRefresh,
        includePlans: true,
      })
      .subscribe({
        next: (res) => {
          console.log('[Verify Customer] Response:', res);
          this.lookupResult = res.data;
          this.subscriberTxBundle = res.data?.transactions || null;
          if (!res.data?.subscriber || res.data?.subscriberStatus?.source === 'unavailable') {
            this.lookupErrorCode = res.data?.subscriberStatus?.errorCode || 'PROVIDER_UNAVAILABLE';
            this.lookupErrorMessage =
              res.data?.subscriberStatus?.message ||
              'Live DTH provider is unavailable or not configured. No fake data shown.';
            this.lookupErrorRetryable = Boolean(res.data?.subscriberStatus?.retryable);
            this.lookupMissingEnvVars = res.data?.subscriberStatus?.missingEnvVars || [];
          } else {
            this.loadDealerCustomers();
          }
          this.loading = false;
        },
        error: (err) => {
          console.error('[Verify Customer] Error:', err?.error || err);
          this.loading = false;
          this.lookupResult = null;
          this.lookupErrorCode = err?.error?.errors?.code || err?.error?.code || 'PROVIDER_UNAVAILABLE';
          this.lookupErrorMessage = err?.error?.message || 'Universal lookup failed.';
          this.lookupErrorRetryable =
            this.lookupErrorCode === 'PROVIDER_TIMEOUT' ||
            this.lookupErrorCode === 'PROVIDER_UNAVAILABLE' ||
            this.lookupErrorCode === 'RATE_LIMITED';
          this.notify(this.lookupErrorMessage, true);
        },
      });
  }

  loadSubscriberProfile(): void {
    const subId = this.lookupSubscriberId.replace(/\D/g, '');
    if (subId.length < 9 || subId.length > 11) {
      this.notify('Enter a valid 9 to 11 digit subscriber / VC number.', true);
      return;
    }
    this.loading = true;
    this.dthAdmin
      .getSubscriberProfile(subId, this.lookupOperatorId, this.lookupForceRefresh)
      .subscribe({
        next: (res) => {
          this.lookupResult = res.data;
          this.loading = false;
        },
        error: (err) => {
          console.error('[Verify Customer] Error:', err?.error || err);
          this.loading = false;
          this.notify(err?.error?.message || 'Failed to fetch subscriber profile.', true);
        },
      });
  }

  loadSubscriberPackages(): void {
    const subId = this.lookupSubscriberId.replace(/\D/g, '');
    if (subId.length < 9 || subId.length > 11) {
      this.notify('Enter a valid 9 to 11 digit subscriber / VC number.', true);
      return;
    }
    this.loading = true;
    this.dthAdmin
      .getSubscriberPackages(subId, {
        operatorId: this.lookupOperatorId,
        forceRefresh: this.lookupForceRefresh,
      })
      .subscribe({
        next: (res) => {
          this.subscriberPackages = res.data;
          this.loading = false;
        },
        error: (err) => {
          console.error('[Verify Customer] Error:', err?.error || err);
          this.loading = false;
          this.notify(err?.error?.message || 'Failed to fetch subscriber packages.', true);
        },
      });
  }

  loadSubscriberChannels(): void {
    const subId = this.lookupSubscriberId.replace(/\D/g, '');
    if (subId.length < 9 || subId.length > 11) {
      this.notify('Enter a valid 9 to 11 digit subscriber / VC number.', true);
      return;
    }
    this.loading = true;
    this.dthAdmin
      .getSubscriberChannels(subId, { operatorId: this.lookupOperatorId })
      .subscribe({
        next: (res) => {
          this.subscriberChannels = res.data;
          this.loading = false;
        },
        error: (err) => {
          console.error('[Verify Customer] Error:', err?.error || err);
          this.loading = false;
          this.notify(err?.error?.message || 'Failed to fetch subscriber channels.', true);
        },
      });
  }

  loadSubscriberTransactions(): void {
    const subId = this.lookupSubscriberId.replace(/\D/g, '');
    if (subId.length < 9 || subId.length > 11) {
      this.notify('Enter a valid 9 to 11 digit subscriber / VC number.', true);
      return;
    }
    this.loading = true;
    this.dthAdmin.getSubscriberTransactions(subId, 5).subscribe({
      next: (res) => {
        this.subscriberTxBundle = res.data;
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.notify(err?.error?.message || 'Failed to fetch subscriber transactions.', true);
      },
    });
  }

  checkTransactionAndStatus(): void {
    const id = this.statusCheckInput.trim();
    if (!id) {
      this.notify('Enter a transaction ID or reference code.', true);
      return;
    }
    this.loading = true;
    forkJoin({
      detail: this.dthAdmin.getTransactionDetail(id),
      status: this.dthAdmin.getRechargeStatus(id),
    }).subscribe({
      next: ({ detail, status }) => {
        this.txDetailResult = detail.data;
        this.rechargeStatusResult = status.data;
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.txDetailResult = null;
        this.rechargeStatusResult = null;
        this.notify(err?.error?.message || 'Transaction not found or status check failed.', true);
      },
    });
  }
}
