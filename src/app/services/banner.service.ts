import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from 'src/environment/environment';
import {
  Banner,
  BannerApiResponse,
  BannerCategoryOption,
  BannerListResponse,
  BannerPayload,
  BannerProductOption,
  BannerQueryParams,
  BannerSettings,
  BannerStatus,
  BannerUploadResult,
} from '../models/banner.model';

@Injectable({
  providedIn: 'root',
})
export class BannerService {
  private readonly apiUrl = environment.apiUrl;

  constructor(private http: HttpClient) {}

  // ── Admin CRUD ──────────────────────────────────────────────────────────

  listAdmin(filters: BannerQueryParams = {}): Observable<BannerListResponse> {
    let params = new HttpParams();
    Object.entries(filters).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== '') {
        params = params.set(key, String(val));
      }
    });
    return this.http.get<BannerListResponse>(`${this.apiUrl}/admin/banners`, { params });
  }

  getById(id: number): Observable<BannerApiResponse<Banner>> {
    return this.http.get<BannerApiResponse<Banner>>(`${this.apiUrl}/admin/banners/${id}`);
  }

  create(payload: BannerPayload): Observable<BannerApiResponse<Banner>> {
    return this.http.post<BannerApiResponse<Banner>>(`${this.apiUrl}/admin/banners`, payload);
  }

  update(id: number, payload: Partial<BannerPayload>): Observable<BannerApiResponse<Banner>> {
    return this.http.put<BannerApiResponse<Banner>>(`${this.apiUrl}/admin/banners/${id}`, payload);
  }

  remove(id: number): Observable<BannerApiResponse<void>> {
    return this.http.delete<BannerApiResponse<void>>(`${this.apiUrl}/admin/banners/${id}`);
  }

  updateStatus(id: number, status: BannerStatus): Observable<BannerApiResponse<Banner>> {
    return this.http.patch<BannerApiResponse<Banner>>(
      `${this.apiUrl}/admin/banners/${id}/status`,
      { status }
    );
  }

  activate(id: number): Observable<BannerApiResponse<Banner>> {
    return this.http.patch<BannerApiResponse<Banner>>(
      `${this.apiUrl}/admin/banners/${id}/activate`,
      {}
    );
  }

  deactivate(id: number): Observable<BannerApiResponse<Banner>> {
    return this.http.patch<BannerApiResponse<Banner>>(
      `${this.apiUrl}/admin/banners/${id}/deactivate`,
      {}
    );
  }

  uploadImage(
    file: File,
    variant: 'desktop' | 'mobile' | 'tablet'
  ): Observable<BannerApiResponse<BannerUploadResult>> {
    const formData = new FormData();
    formData.append('image', file);
    formData.append('variant', variant);
    return this.http.post<BannerApiResponse<BannerUploadResult>>(
      `${this.apiUrl}/admin/banners/upload`,
      formData
    );
  }

  preview(id: number, platform: 'web' | 'mobile' = 'web'): Observable<BannerApiResponse<Banner & { preview_image_url: string }>> {
    return this.http.post<BannerApiResponse<Banner & { preview_image_url: string }>>(
      `${this.apiUrl}/admin/banners/${id}/preview`,
      { platform }
    );
  }

  getSettings(): Observable<BannerApiResponse<BannerSettings>> {
    return this.http.get<BannerApiResponse<BannerSettings>>(`${this.apiUrl}/admin/banners/settings`);
  }

  updateSettings(settings: Partial<BannerSettings>): Observable<BannerApiResponse<BannerSettings>> {
    return this.http.put<BannerApiResponse<BannerSettings>>(
      `${this.apiUrl}/admin/banners/settings`,
      settings
    );
  }

  // ── Public Storefront Feed ──────────────────────────────────────────────

  getPublicBanners(
    platform: 'web' | 'mobile' = 'web',
    categoryId?: number
  ): Observable<BannerListResponse> {
    let params = new HttpParams().set('platform', platform);
    if (categoryId) {
      params = params.set('category_id', String(categoryId));
    }
    return this.http.get<BannerListResponse>(`${this.apiUrl}/banners`, { params });
  }

  // ── Existing Dynamic Category / Subcategory / Product Lookups ───────────

  private extractArray(res: any): any[] {
    if (Array.isArray(res?.data?.data)) return res.data.data;
    if (Array.isArray(res?.data?.items)) return res.data.items;
    if (Array.isArray(res?.data?.products)) return res.data.products;
    if (Array.isArray(res?.data)) return res.data;
    if (Array.isArray(res?.items)) return res.items;
    if (Array.isArray(res)) return res;
    return [];
  }

  getAllCategories(): Observable<BannerCategoryOption[]> {
    return this.http.get<any>(`${this.apiUrl}/categories`).pipe(
      map((res) =>
        this.extractArray(res).filter(
          (c: any) => c && c.status !== false && String(c.status).toLowerCase() !== 'inactive'
        )
      )
    );
  }

  getActiveCategories(): Observable<BannerCategoryOption[]> {
    return this.http.get<any>(`${this.apiUrl}/categories/parents/list`).pipe(
      map((res) =>
        this.extractArray(res).filter(
          (c: any) => c && c.status !== false && String(c.status).toLowerCase() !== 'inactive'
        )
      )
    );
  }

  getSubcategories(parentId: number): Observable<BannerCategoryOption[]> {
    return this.http.get<any>(`${this.apiUrl}/categories/children/${parentId}`).pipe(
      map((res) =>
        this.extractArray(res).filter(
          (c: any) => c && c.status !== false && String(c.status).toLowerCase() !== 'inactive'
        )
      )
    );
  }

  getProducts(search?: string): Observable<BannerProductOption[]> {
    let params = new HttpParams().set('limit', '100');
    if (search) params = params.set('search', search);
    return this.http.get<any>(`${this.apiUrl}/products`, { params }).pipe(
      map((res) => this.extractArray(res))
    );
  }
}
