import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from 'src/environment/environment';
import { BannerAnalyticsSummary, BannerApiResponse } from '../models/banner.model';

const SESSION_KEY = 'svk_banner_session_id';

@Injectable({
  providedIn: 'root',
})
export class BannerAnalyticsService {
  private readonly apiUrl = environment.apiUrl;
  private recordedImpressions = new Set<number>();

  constructor(private http: HttpClient) {}

  private getSessionId(): string {
    try {
      let sid = sessionStorage.getItem(SESSION_KEY);
      if (!sid) {
        sid = `web-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
        sessionStorage.setItem(SESSION_KEY, sid);
      }
      return sid;
    } catch {
      return `web-anon-${Date.now()}`;
    }
  }

  trackImpression(bannerId: number, platform: 'web' | 'mobile' = 'web'): void {
    if (!bannerId || this.recordedImpressions.has(bannerId)) return;
    this.recordedImpressions.add(bannerId);

    this.http
      .post(`${this.apiUrl}/banners/${bannerId}/impression`, {
        platform,
        session_id: this.getSessionId(),
      })
      .subscribe({
        error: () => {
          this.recordedImpressions.delete(bannerId);
        },
      });
  }

  trackClick(bannerId: number, platform: 'web' | 'mobile' = 'web'): void {
    if (!bannerId) return;
    this.http
      .post(`${this.apiUrl}/banners/${bannerId}/click`, {
        platform,
        session_id: this.getSessionId(),
      })
      .subscribe({ error: () => {} });
  }

  getDashboardAnalytics(
    startDate?: string,
    endDate?: string
  ): Observable<BannerApiResponse<BannerAnalyticsSummary>> {
    let params = new HttpParams();
    if (startDate) params = params.set('start_date', startDate);
    if (endDate) params = params.set('end_date', endDate);
    return this.http.get<BannerApiResponse<BannerAnalyticsSummary>>(
      `${this.apiUrl}/admin/banners/analytics`,
      { params }
    );
  }

  getBannerAnalytics(
    bannerId: number,
    startDate?: string,
    endDate?: string
  ): Observable<BannerApiResponse<any>> {
    let params = new HttpParams();
    if (startDate) params = params.set('start_date', startDate);
    if (endDate) params = params.set('end_date', endDate);
    return this.http.get<BannerApiResponse<any>>(
      `${this.apiUrl}/admin/banners/${bannerId}/analytics`,
      { params }
    );
  }

  exportAnalyticsCsv(summary: BannerAnalyticsSummary): void {
    const header = ['Banner ID', 'Title', 'Status', 'Campaign', 'Impressions', 'Clicks', 'CTR (%)'];
    const rows = (summary.banners || []).map((b) => [
      b.banner_id,
      `"${String(b.title || '').replace(/"/g, '""')}"`,
      b.status,
      `"${String(b.campaign_name || '').replace(/"/g, '""')}"`,
      b.impressions,
      b.clicks,
      b.ctr,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `banner-analytics-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }
}
