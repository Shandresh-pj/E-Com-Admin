export type BannerType =
  | 'promotional'
  | 'category'
  | 'product'
  | 'campaign'
  | 'seasonal'
  | 'custom';

export type BannerRedirectType =
  | 'category'
  | 'subcategory'
  | 'product'
  | 'internal_page'
  | 'external_url';

export type BannerDisplayPlatform = 'web' | 'mobile' | 'both';

export type BannerStatus = 'active' | 'inactive' | 'scheduled' | 'expired';

export interface Banner {
  id: number;
  title: string;
  description: string | null;
  desktop_image_url: string | null;
  mobile_image_url: string | null;
  tablet_image_url: string | null;
  image_url?: string | null;
  banner_type: BannerType;
  redirect_type: BannerRedirectType;
  redirect_target_id: number | null;
  redirect_url: string | null;
  primary_category_id: number | null;
  subcategory_id: number | null;
  category_ids?: number[];
  category_name?: string | null;
  subcategory_name?: string | null;
  destination_label?: string | null;
  destination_valid?: boolean;
  display_platform: BannerDisplayPlatform;
  display_order: number;
  start_date: string | null;
  end_date: string | null;
  status: BannerStatus;
  manually_deactivated?: boolean;
  campaign_name: string | null;
  internal_ref?: string | null;
  image_metadata?: Record<string, any> | null;
  created_at?: string;
  updated_at?: string;
}

export interface BannerPayload {
  title: string;
  description?: string | null;
  desktop_image_url?: string | null;
  mobile_image_url?: string | null;
  tablet_image_url?: string | null;
  banner_type: BannerType;
  redirect_type: BannerRedirectType;
  redirect_target_id?: number | null;
  redirect_url?: string | null;
  primary_category_id?: number | null;
  subcategory_id?: number | null;
  category_ids?: number[];
  display_platform: BannerDisplayPlatform;
  display_order: number;
  start_date?: string | null;
  end_date?: string | null;
  status: BannerStatus;
  campaign_name?: string | null;
  internal_ref?: string | null;
  image_metadata?: Record<string, any> | null;
}

export interface BannerPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface BannerListResponse {
  success: boolean;
  data: Banner[];
  pagination?: BannerPagination;
  version?: number;
  platform?: 'web' | 'mobile';
  count?: number;
}

export interface BannerApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
  errors?: string[];
}

export interface BannerUploadResult {
  variant: 'desktop' | 'mobile' | 'tablet';
  url: string;
  filename: string;
  width: number;
  height: number;
  sizeBytes: number;
  format: string;
  originalName: string;
}

export interface BannerCategoryOption {
  id: number;
  name: string;
  parent_id?: number | null;
  status?: boolean;
  image?: string | null;
}

export interface BannerProductOption {
  id: number;
  name: string;
  price?: number;
  status?: string;
  image?: string | null;
}

export interface BannerMetricRow {
  banner_id: number;
  title: string;
  status: BannerStatus;
  campaign_name: string | null;
  impressions: number;
  clicks: number;
  ctr: number;
}

export interface BannerPlatformStat {
  impressions: number;
  clicks: number;
  ctr: number;
}

export interface BannerAnalyticsSummary {
  overview: {
    total_banners: number;
    active_banners: number;
    inactive_banners: number;
    scheduled_banners: number;
    expired_banners: number;
    total_impressions: number;
    total_clicks: number;
    overall_ctr: number;
  };
  platform_performance: {
    web: BannerPlatformStat;
    mobile: BannerPlatformStat;
  };
  top_performing: BannerMetricRow[];
  lowest_performing: BannerMetricRow[];
  banners: BannerMetricRow[];
  campaigns: Array<{
    campaign_name: string;
    impressions: number;
    clicks: number;
    ctr: number;
  }>;
  categories: Array<{
    category_id: number | null;
    category_name: string;
    impressions: number;
    clicks: number;
    ctr: number;
  }>;
}

export interface BannerSettings {
  max_upload_mb: string;
  autoplay_interval_ms: string;
  impression_threshold_pct: string;
  cache_ttl_seconds: string;
  allowed_formats: string;
}

export interface BannerQueryParams {
  search?: string;
  status?: string;
  platform?: string;
  banner_type?: string;
  category_id?: number | string;
  start_date?: string;
  end_date?: string;
  sortBy?: string;
  sortOrder?: 'ASC' | 'DESC';
  page?: number;
  limit?: number;
}
