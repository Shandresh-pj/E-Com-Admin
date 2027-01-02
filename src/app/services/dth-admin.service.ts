import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { finalize, shareReplay, tap, timeout } from 'rxjs/operators';
import { environment } from 'src/environment/environment';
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
  DthAdminUpdateConnectionPayload,
  DthAdminUpdateDealerPayload,
  DthAdminUpdateTicketPayload,
  DthAdminUserOption,
  DthAdminWalletTransaction,
  DthApiResponse,
  DthDealerCustomerRecord,
  DthOperatorsResponse,
  DthProviderHealthResponse,
  DthRechargeStatusResponse,
  DthSubscriberChannelsResponse,
  DthSubscriberPackagesResponse,
  DthSubscriberTransactionsBundle,
  DthUniversalLookupPayload,
  DthUniversalLookupResponse,
} from '../models/dth-admin.model';

@Injectable({
  providedIn: 'root',
})
export class DthAdminService {
  private readonly baseUrl = `${environment.apiUrl}/dth/admin`;
  private readonly dthUrl = `${environment.apiUrl}/dth`;
  private readonly apiTimeoutMs = 15000;
  private readonly cacheTtlMs = 30000;

  private overviewCache: { data: DthApiResponse<DthAdminOverview>; ts: number } | null = null;
  private overviewInFlight$: Observable<DthApiResponse<DthAdminOverview>> | null = null;

  private dealersCache = new Map<string, { data: DthApiResponse<DthAdminDealer[]>; ts: number }>();
  private dealersInFlight = new Map<string, Observable<DthApiResponse<DthAdminDealer[]>>>();

  constructor(private http: HttpClient) {}

  getCachedOverview(): DthAdminOverview | null {
    return this.overviewCache?.data?.data ?? null;
  }

  getCachedDealers(search = ''): DthAdminDealer[] | null {
    const key = search.trim().toLowerCase();
    return this.dealersCache.get(key)?.data?.data ?? null;
  }

  invalidateOverviewCache(): void {
    this.overviewCache = null;
  }

  invalidateDealersCache(): void {
    this.dealersCache.clear();
  }

  patchCachedDealer(updated: Partial<DthAdminDealer> & { id: number }): void {
    this.dealersCache.forEach((entry) => {
      if (!entry.data?.data) return;
      entry.data = {
        ...entry.data,
        data: entry.data.data.map((d) => (d.id === updated.id ? { ...d, ...updated } : d)),
      };
    });
  }

  getOverview(forceRefresh = false): Observable<DthApiResponse<DthAdminOverview>> {
    const isFresh =
      !forceRefresh &&
      this.overviewCache !== null &&
      Date.now() - this.overviewCache.ts < this.cacheTtlMs;

    if (isFresh && this.overviewCache) {
      return new Observable<DthApiResponse<DthAdminOverview>>((observer) => {
        observer.next(this.overviewCache!.data);
        observer.complete();
      });
    }

    if (!forceRefresh && this.overviewInFlight$) {
      return this.overviewInFlight$;
    }

    const req$ = this.http
      .get<DthApiResponse<DthAdminOverview>>(`${this.baseUrl}/overview`)
      .pipe(
        timeout(this.apiTimeoutMs),
        tap((res) => {
          this.overviewCache = { data: res, ts: Date.now() };
        }),
        finalize(() => {
          this.overviewInFlight$ = null;
        }),
        shareReplay(1)
      );

    this.overviewInFlight$ = req$;
    return req$;
  }

  getDealers(search = '', forceRefresh = false): Observable<DthApiResponse<DthAdminDealer[]>> {
    const trimmed = search.trim();
    const key = trimmed.toLowerCase();
    const cached = this.dealersCache.get(key);
    const isFresh = !forceRefresh && cached !== undefined && Date.now() - cached.ts < this.cacheTtlMs;

    if (isFresh && cached) {
      return new Observable<DthApiResponse<DthAdminDealer[]>>((observer) => {
        observer.next(cached.data);
        observer.complete();
      });
    }

    const existing = this.dealersInFlight.get(key);
    if (!forceRefresh && existing) {
      return existing;
    }

    let params = new HttpParams();
    if (trimmed) params = params.set('search', trimmed);

    const req$ = this.http
      .get<DthApiResponse<DthAdminDealer[]>>(`${this.baseUrl}/dealers`, { params })
      .pipe(
        timeout(this.apiTimeoutMs),
        tap((res) => {
          this.dealersCache.set(key, { data: res, ts: Date.now() });
        }),
        finalize(() => {
          this.dealersInFlight.delete(key);
        }),
        shareReplay(1)
      );

    this.dealersInFlight.set(key, req$);
    return req$;
  }

  updateDealerCommission(
    dealerProfileId: number,
    commissionRate: number
  ): Observable<DthApiResponse<{ id: number; commissionRate: number; walletBalance?: number }>> {
    return this.http
      .patch<DthApiResponse<{ id: number; commissionRate: number; walletBalance?: number }>>(
        `${this.baseUrl}/dealers/${dealerProfileId}/commission`,
        { commissionRate }
      )
      .pipe(
        timeout(this.apiTimeoutMs),
        tap((res) => {
          if (res?.data) {
            this.patchCachedDealer({
              id: res.data.id ?? dealerProfileId,
              commissionRate: Number(res.data.commissionRate ?? commissionRate),
              ...(res.data.walletBalance !== undefined
                ? { walletBalance: Number(res.data.walletBalance) }
                : {}),
            });
          }
          this.invalidateOverviewCache();
        })
      );
  }

  adjustDealerWallet(
    dealerProfileId: number,
    amount: number,
    reason: string
  ): Observable<DthApiResponse<{ id: number; walletBalance: number; referenceId: string }>> {
    return this.http
      .post<DthApiResponse<{ id: number; walletBalance: number; referenceId: string }>>(
        `${this.baseUrl}/dealers/${dealerProfileId}/wallet-adjust`,
        { amount, reason }
      )
      .pipe(
        timeout(this.apiTimeoutMs),
        tap((res) => {
          if (res?.data) {
            this.patchCachedDealer({
              id: res.data.id ?? dealerProfileId,
              walletBalance: Number(res.data.walletBalance),
            });
          }
          this.invalidateOverviewCache();
        })
      );
  }

  getConnections(search = '', operatorId = 'all'): Observable<DthApiResponse<DthAdminConnection[]>> {
    let params = new HttpParams();
    if (search.trim()) params = params.set('search', search.trim());
    if (operatorId && operatorId !== 'all') params = params.set('operatorId', operatorId);
    return this.http.get<DthApiResponse<DthAdminConnection[]>>(`${this.baseUrl}/connections`, { params });
  }

  getTransactions(filters: {
    search?: string;
    type?: string;
    operatorId?: string;
  } = {}): Observable<DthApiResponse<DthAdminTransaction[]>> {
    let params = new HttpParams();
    if (filters.search?.trim()) params = params.set('search', filters.search.trim());
    if (filters.type && filters.type !== 'all') params = params.set('type', filters.type);
    if (filters.operatorId && filters.operatorId !== 'all') params = params.set('operatorId', filters.operatorId);
    return this.http.get<DthApiResponse<DthAdminTransaction[]>>(`${this.baseUrl}/transactions`, { params });
  }

  getTickets(status = 'all'): Observable<DthApiResponse<DthAdminTicket[]>> {
    let params = new HttpParams();
    if (status && status !== 'all') params = params.set('status', status);
    return this.http.get<DthApiResponse<DthAdminTicket[]>>(`${this.baseUrl}/tickets`, { params });
  }

  updateTicketStatus(
    ticketIdOrCode: string | number,
    status: 'Open' | 'In Progress' | 'Resolved',
    etaText?: string
  ): Observable<DthApiResponse<DthAdminTicket>> {
    return this.http.patch<DthApiResponse<DthAdminTicket>>(
      `${this.baseUrl}/tickets/${ticketIdOrCode}/status`,
      { status, etaText }
    );
  }

  // ── Catalog: Packs & Channels ──────────────────────────────────────────────
  getPacks(): Observable<DthApiResponse<DthAdminPack[]>> {
    return this.http.get<DthApiResponse<DthAdminPack[]>>(`${this.baseUrl}/packs`);
  }

  createPack(payload: DthAdminPack): Observable<DthApiResponse<DthAdminPack>> {
    return this.http.post<DthApiResponse<DthAdminPack>>(`${this.baseUrl}/packs`, payload);
  }

  updatePack(id: number, payload: DthAdminPack): Observable<DthApiResponse<DthAdminPack>> {
    return this.http.put<DthApiResponse<DthAdminPack>>(`${this.baseUrl}/packs/${id}`, payload);
  }

  togglePack(id: number): Observable<DthApiResponse<DthAdminPack>> {
    return this.http.patch<DthApiResponse<DthAdminPack>>(`${this.baseUrl}/packs/${id}/toggle`, {});
  }

  getChannels(): Observable<DthApiResponse<DthAdminChannel[]>> {
    return this.http.get<DthApiResponse<DthAdminChannel[]>>(`${this.baseUrl}/channels`);
  }

  createChannel(payload: DthAdminChannel): Observable<DthApiResponse<DthAdminChannel>> {
    return this.http.post<DthApiResponse<DthAdminChannel>>(`${this.baseUrl}/channels`, payload);
  }

  updateChannel(id: number, payload: DthAdminChannel): Observable<DthApiResponse<DthAdminChannel>> {
    return this.http.put<DthApiResponse<DthAdminChannel>>(`${this.baseUrl}/channels/${id}`, payload);
  }

  toggleChannel(id: number): Observable<DthApiResponse<DthAdminChannel>> {
    return this.http.patch<DthApiResponse<DthAdminChannel>>(`${this.baseUrl}/channels/${id}/toggle`, {});
  }

  deletePack(id: number): Observable<DthApiResponse<{ id: number; deleted: boolean }>> {
    return this.http.delete<DthApiResponse<{ id: number; deleted: boolean }>>(`${this.baseUrl}/packs/${id}`);
  }

  deleteChannel(id: number): Observable<DthApiResponse<{ id: number; deleted: boolean }>> {
    return this.http.delete<DthApiResponse<{ id: number; deleted: boolean }>>(`${this.baseUrl}/channels/${id}`);
  }

  // ── Extended CRUD: Users, Dealers, Connections, Transactions, Payments, Tickets
  getUsers(): Observable<DthApiResponse<DthAdminUserOption[]>> {
    return this.http.get<DthApiResponse<DthAdminUserOption[]>>(`${this.baseUrl}/users`);
  }

  createDealer(payload: DthAdminCreateDealerPayload): Observable<DthApiResponse<DthAdminDealer>> {
    return this.http
      .post<DthApiResponse<DthAdminDealer>>(`${this.baseUrl}/dealers`, payload)
      .pipe(
        timeout(this.apiTimeoutMs),
        tap(() => {
          this.invalidateDealersCache();
          this.invalidateOverviewCache();
        })
      );
  }

  updateDealer(
    dealerProfileId: number,
    payload: DthAdminUpdateDealerPayload
  ): Observable<DthApiResponse<DthAdminDealer>> {
    return this.http
      .put<DthApiResponse<DthAdminDealer>>(
        `${this.baseUrl}/dealers/${dealerProfileId}`,
        payload
      )
      .pipe(
        timeout(this.apiTimeoutMs),
        tap((res) => {
          if (res?.data?.id) {
            this.patchCachedDealer(res.data);
          } else {
            this.invalidateDealersCache();
          }
          this.invalidateOverviewCache();
        })
      );
  }

  getDealerWalletTransactions(
    dealerProfileId: number
  ): Observable<DthApiResponse<DthAdminWalletTransaction[]>> {
    return this.http
      .get<DthApiResponse<DthAdminWalletTransaction[]>>(
        `${this.baseUrl}/dealers/${dealerProfileId}/wallet-transactions`
      )
      .pipe(timeout(this.apiTimeoutMs));
  }

  deleteDealer(dealerProfileId: number): Observable<DthApiResponse<{ id: number; deleted: boolean }>> {
    return this.http
      .delete<DthApiResponse<{ id: number; deleted: boolean }>>(
        `${this.baseUrl}/dealers/${dealerProfileId}`
      )
      .pipe(
        timeout(this.apiTimeoutMs),
        tap(() => {
          this.invalidateDealersCache();
          this.invalidateOverviewCache();
        })
      );
  }

  createConnection(
    payload: DthAdminCreateConnectionPayload
  ): Observable<DthApiResponse<DthAdminConnection>> {
    return this.http.post<DthApiResponse<DthAdminConnection>>(`${this.baseUrl}/connections`, payload);
  }

  updateConnection(
    id: number,
    payload: DthAdminUpdateConnectionPayload
  ): Observable<DthApiResponse<DthAdminConnection>> {
    return this.http.put<DthApiResponse<DthAdminConnection>>(
      `${this.baseUrl}/connections/${id}`,
      payload
    );
  }

  deleteConnection(id: number): Observable<DthApiResponse<{ id: number; deleted: boolean }>> {
    return this.http.delete<DthApiResponse<{ id: number; deleted: boolean }>>(
      `${this.baseUrl}/connections/${id}`
    );
  }

  refreshConnectionSignal(
    id: number
  ): Observable<DthApiResponse<{ id: number; signalQuality: number; message: string }>> {
    return this.http.post<DthApiResponse<{ id: number; signalQuality: number; message: string }>>(
      `${this.baseUrl}/connections/${id}/refresh-signal`,
      {}
    );
  }

  updateTransactionStatus(
    id: number,
    status: 'Success' | 'Pending' | 'Failed'
  ): Observable<DthApiResponse<DthAdminTransaction>> {
    return this.http.patch<DthApiResponse<DthAdminTransaction>>(
      `${this.baseUrl}/transactions/${id}/status`,
      { status }
    );
  }

  deleteTransaction(id: number): Observable<DthApiResponse<{ id: number; deleted: boolean }>> {
    return this.http.delete<DthApiResponse<{ id: number; deleted: boolean }>>(
      `${this.baseUrl}/transactions/${id}`
    );
  }

  getPayments(status = 'all'): Observable<DthApiResponse<DthAdminPayment[]>> {
    let params = new HttpParams();
    if (status && status !== 'all') params = params.set('status', status);
    return this.http.get<DthApiResponse<DthAdminPayment[]>>(`${this.baseUrl}/payments`, { params });
  }

  createTicket(payload: DthAdminCreateTicketPayload): Observable<DthApiResponse<DthAdminTicket>> {
    return this.http.post<DthApiResponse<DthAdminTicket>>(`${this.baseUrl}/tickets`, payload);
  }

  updateTicket(
    ticketIdOrCode: string | number,
    payload: DthAdminUpdateTicketPayload
  ): Observable<DthApiResponse<DthAdminTicket>> {
    return this.http.put<DthApiResponse<DthAdminTicket>>(
      `${this.baseUrl}/tickets/${ticketIdOrCode}`,
      payload
    );
  }

  deleteTicket(
    ticketIdOrCode: string | number
  ): Observable<DthApiResponse<{ id: string; deleted: boolean }>> {
    return this.http.delete<DthApiResponse<{ id: string; deleted: boolean }>>(
      `${this.baseUrl}/tickets/${ticketIdOrCode}`
    );
  }

  // ── Real-Time Universal Lookup, Operators, Packages, Channels & Status ─────
  getOperators(): Observable<DthApiResponse<DthOperatorsResponse>> {
    return this.http.get<DthApiResponse<DthOperatorsResponse>>(`${this.dthUrl}/operators`);
  }

  getProviderHealth(): Observable<DthApiResponse<DthProviderHealthResponse>> {
    return this.http.get<DthApiResponse<DthProviderHealthResponse>>(
      `${this.baseUrl}/provider-health`
    );
  }

  getDealerCustomers(): Observable<DthApiResponse<DthDealerCustomerRecord[]>> {
    return this.http.get<DthApiResponse<DthDealerCustomerRecord[]>>(
      `${this.dthUrl}/dealer/customers`
    );
  }

  toggleSaveDealerCustomer(payload: {
    subscriberId: string;
    operatorId: string;
  }): Observable<DthApiResponse<DthDealerCustomerRecord>> {
    return this.http.post<DthApiResponse<DthDealerCustomerRecord>>(
      `${this.dthUrl}/dealer/customers/save`,
      payload
    );
  }

  universalLookup(
    payload: DthUniversalLookupPayload
  ): Observable<DthApiResponse<DthUniversalLookupResponse>> {
    return this.http.post<DthApiResponse<DthUniversalLookupResponse>>(
      `${this.dthUrl}/lookup`,
      payload
    );
  }

  getSubscriberProfile(
    subscriberId: string,
    operatorId?: string,
    forceRefresh = false
  ): Observable<DthApiResponse<DthUniversalLookupResponse>> {
    let params = new HttpParams();
    if (operatorId && operatorId !== 'auto') params = params.set('operatorId', operatorId);
    if (forceRefresh) params = params.set('forceRefresh', 'true');
    return this.http.get<DthApiResponse<DthUniversalLookupResponse>>(
      `${this.dthUrl}/subscriber/${encodeURIComponent(subscriberId)}`,
      { params }
    );
  }

  getSubscriberPackages(
    subscriberId: string,
    filters: {
      operatorId?: string;
      search?: string;
      language?: string;
      category?: string;
      sort?: string;
      forceRefresh?: boolean;
    } = {}
  ): Observable<DthApiResponse<DthSubscriberPackagesResponse>> {
    let params = new HttpParams();
    if (filters.operatorId && filters.operatorId !== 'auto') {
      params = params.set('operatorId', filters.operatorId);
    }
    if (filters.search?.trim()) params = params.set('search', filters.search.trim());
    if (filters.language && filters.language !== 'all') params = params.set('language', filters.language);
    if (filters.category && filters.category !== 'all') params = params.set('category', filters.category);
    if (filters.sort) params = params.set('sort', filters.sort);
    if (filters.forceRefresh) params = params.set('forceRefresh', 'true');
    return this.http.get<DthApiResponse<DthSubscriberPackagesResponse>>(
      `${this.dthUrl}/subscriber/${encodeURIComponent(subscriberId)}/packages`,
      { params }
    );
  }

  getSubscriberChannels(
    subscriberId: string,
    filters: {
      operatorId?: string;
      category?: string;
      language?: string;
      quality?: string;
      search?: string;
    } = {}
  ): Observable<DthApiResponse<DthSubscriberChannelsResponse>> {
    let params = new HttpParams();
    if (filters.operatorId && filters.operatorId !== 'auto') {
      params = params.set('operatorId', filters.operatorId);
    }
    if (filters.category && filters.category !== 'all') params = params.set('category', filters.category);
    if (filters.language && filters.language !== 'all') params = params.set('language', filters.language);
    if (filters.quality && filters.quality !== 'all') params = params.set('quality', filters.quality);
    if (filters.search?.trim()) params = params.set('search', filters.search.trim());
    return this.http.get<DthApiResponse<DthSubscriberChannelsResponse>>(
      `${this.dthUrl}/subscriber/${encodeURIComponent(subscriberId)}/channels`,
      { params }
    );
  }

  getSubscriberTransactions(
    subscriberId: string,
    limit = 5
  ): Observable<DthApiResponse<DthSubscriberTransactionsBundle>> {
    const params = new HttpParams().set('limit', String(limit));
    return this.http.get<DthApiResponse<DthSubscriberTransactionsBundle>>(
      `${this.dthUrl}/subscriber/${encodeURIComponent(subscriberId)}/transactions`,
      { params }
    );
  }

  getTransactionDetail(
    transactionId: string | number
  ): Observable<DthApiResponse<DthAdminTransaction>> {
    return this.http.get<DthApiResponse<DthAdminTransaction>>(
      `${this.dthUrl}/transactions/${encodeURIComponent(String(transactionId))}`
    );
  }

  getRechargeStatus(
    transactionId: string | number
  ): Observable<DthApiResponse<DthRechargeStatusResponse>> {
    return this.http.get<DthApiResponse<DthRechargeStatusResponse>>(
      `${this.dthUrl}/recharge/${encodeURIComponent(String(transactionId))}/status`
    );
  }
}
