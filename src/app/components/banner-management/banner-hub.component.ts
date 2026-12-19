import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Subscription } from 'rxjs';
import {
  Banner,
  BannerAnalyticsSummary,
  BannerCategoryOption,
  BannerDisplayPlatform,
  BannerPayload,
  BannerProductOption,
  BannerQueryParams,
  BannerRedirectType,
  BannerStatus,
  BannerType,
} from 'src/app/models/banner.model';
import { BannerService } from 'src/app/services/banner.service';
import { BannerAnalyticsService } from 'src/app/services/banner-analytics.service';
import { SocketService } from 'src/app/Securities/Services/socket.service';
import { BannerPreviewDialogComponent } from './banner-preview-dialog.component';
import { ClockTimepickerComponent } from '../clock-timepicker/clock-timepicker';
import { toFileUrl } from 'src/utils/file-url';

export type BannerHubTab = 'banners' | 'editor' | 'analytics' | 'settings';

@Component({
  selector: 'app-banner-hub',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    RouterModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatTableModule,
    MatPaginatorModule,
    MatProgressBarModule,
    MatProgressSpinnerModule,
    MatDatepickerModule,
    MatNativeDateModule,
    MatDialogModule,
    MatSnackBarModule,
    MatTooltipModule,
  ],
  templateUrl: './banner-hub.component.html',
  styleUrls: ['./banner-hub.component.scss'],
})
export class BannerHubComponent implements OnInit, OnDestroy {
  activeTab: BannerHubTab = 'banners';

  // ── Shared Dynamic Catalog Lookups ──────────────────────────────────────
  allCategories: BannerCategoryOption[] = [];
  categories: BannerCategoryOption[] = [];
  subcategories: BannerCategoryOption[] = [];
  products: BannerProductOption[] = [];
  loadingCategories = false;
  loadingSubcategories = false;

  // ── Tab 1: Banners List ─────────────────────────────────────────────────
  banners: Banner[] = [];
  loadingBanners = false;
  totalBanners = 0;
  readonly tableColumns = ['preview', 'platform', 'destination', 'order', 'schedule', 'status', 'actions'];

  filters: BannerQueryParams = {
    search: '',
    status: '',
    platform: '',
    category_id: '',
    sortBy: 'display_order',
    sortOrder: 'ASC',
    page: 1,
    limit: 10,
  };

  // ── Tab 2: Create / Edit Form ───────────────────────────────────────────
  bannerForm: FormGroup;
  isEditMode = false;
  editingBannerId: number | null = null;
  savingBanner = false;
  loadingEditBanner = false;

  uploading: Record<'desktop' | 'mobile' | 'tablet', boolean> = {
    desktop: false,
    mobile: false,
    tablet: false,
  };
  editorPreviewMode: 'web' | 'mobile' = 'web';

  readonly imageSlots: Array<{
    key: 'desktop' | 'mobile' | 'tablet';
    label: string;
    hint: string;
    control: string;
  }> = [
    { key: 'desktop', label: 'Desktop Banner', hint: 'Recommended 1920 × 800 px', control: 'desktop_image_url' },
    { key: 'mobile', label: 'Mobile Banner', hint: 'Recommended 900 × 600 px', control: 'mobile_image_url' },
    { key: 'tablet', label: 'Tablet Banner (Optional)', hint: 'Recommended 1200 × 600 px', control: 'tablet_image_url' },
  ];

  readonly bannerTypes: Array<{ value: BannerType; label: string }> = [
    { value: 'promotional', label: 'Promotional' },
    { value: 'category', label: 'Category' },
    { value: 'product', label: 'Product' },
    { value: 'campaign', label: 'Campaign' },
    { value: 'seasonal', label: 'Seasonal' },
    { value: 'custom', label: 'Custom' },
  ];

  readonly redirectTypes: Array<{ value: BannerRedirectType; label: string }> = [
    { value: 'category', label: 'Category' },
    { value: 'subcategory', label: 'Subcategory' },
    { value: 'product', label: 'Product' },
    { value: 'internal_page', label: 'Internal Application Page' },
    { value: 'external_url', label: 'External Website URL' },
  ];

  // ── Tab 3: Analytics ────────────────────────────────────────────────────
  analytics: BannerAnalyticsSummary | null = null;
  loadingAnalytics = false;
  analyticsStartDate: Date | null = null;
  analyticsEndDate: Date | null = null;
  readonly analyticsColumns = ['title', 'campaign', 'status', 'impressions', 'clicks', 'ctr'];

  // ── Tab 4: Settings ─────────────────────────────────────────────────────
  settingsForm: FormGroup;
  savingSettings = false;
  loadingSettings = false;

  private subscriptions = new Subscription();

  constructor(
    private fb: FormBuilder,
    private route: ActivatedRoute,
    private router: Router,
    private bannerService: BannerService,
    private analyticsService: BannerAnalyticsService,
    private socketService: SocketService,
    private dialog: MatDialog,
    private snackBar: MatSnackBar
  ) {
    this.bannerForm = this.fb.group({
      title: ['', [Validators.required, Validators.maxLength(200)]],
      description: [''],
      desktop_image_url: [''],
      mobile_image_url: [''],
      tablet_image_url: [''],
      banner_type: ['promotional' as BannerType, Validators.required],
      redirect_type: ['category' as BannerRedirectType, Validators.required],
      redirect_target_id: [null],
      redirect_url: [''],
      primary_category_id: [null],
      subcategory_id: [null],
      display_platform: ['both' as BannerDisplayPlatform, Validators.required],
      display_order: [0, [Validators.required, Validators.min(0)]],
      start_date: [null as Date | null],
      start_time: ['00:00'],
      end_date: [null as Date | null],
      end_time: ['23:59'],
      status: ['active' as BannerStatus, Validators.required],
      campaign_name: [''],
      internal_ref: [''],
    });

    this.settingsForm = this.fb.group({
      max_upload_mb: ['5', [Validators.required, Validators.min(1), Validators.max(20)]],
      autoplay_interval_ms: ['4500', [Validators.required, Validators.min(2000), Validators.max(15000)]],
      impression_threshold_pct: ['50', [Validators.required, Validators.min(10), Validators.max(100)]],
      cache_ttl_seconds: ['60', [Validators.required, Validators.min(10), Validators.max(3600)]],
      allowed_formats: ['jpeg,jpg,png,webp,avif', Validators.required],
    });
  }

  ngOnInit(): void {
    this.loadLookups();
    this.loadAnalytics();
    this.loadBanners(1);
    this.loadSettings();

    // Real-time dynamic sync with existing backend Socket.IO events
    this.socketService.connect();
    this.subscriptions.add(
      this.socketService.on('category-update').subscribe(() => {
        this.loadCategories();
        const selectedCatId = this.bannerForm.get('primary_category_id')?.value;
        if (selectedCatId) {
          this.fetchSubcategories(Number(selectedCatId));
        }
      })
    );
    this.subscriptions.add(
      this.socketService.on('banners:updated').subscribe(() => {
        if (this.activeTab === 'banners') {
          this.loadBanners();
        }
        this.loadAnalytics();
      })
    );

    this.subscriptions.add(
      this.route.data.subscribe((data) => {
        const defaultTab = data['tab'] as BannerHubTab | undefined;
        if (defaultTab) {
          this.activeTab = defaultTab;
        }
      })
    );

    this.subscriptions.add(
      this.route.paramMap.subscribe((params) => {
        const idParam = params.get('id');
        if (idParam) {
          this.startEditById(Number(idParam));
        }
      })
    );

    this.subscriptions.add(
      this.route.queryParamMap.subscribe((qp) => {
        const tab = qp.get('tab') as BannerHubTab | null;
        if (tab && ['banners', 'editor', 'analytics', 'settings'].includes(tab)) {
          this.activeTab = tab;
        }
      })
    );
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  get overview(): BannerAnalyticsSummary['overview'] | null {
    return this.analytics?.overview ?? null;
  }

  // ── Tab Switching ───────────────────────────────────────────────────────
  switchTab(tab: BannerHubTab): void {
    if (tab === 'editor' && this.activeTab !== 'editor' && !this.isEditMode) {
      this.resetBannerForm();
    }
    this.activeTab = tab;
    if (tab === 'banners') {
      this.loadBanners();
    } else if (tab === 'analytics') {
      this.loadAnalytics();
    } else if (tab === 'settings') {
      this.loadSettings();
    }
  }

  openCreateTab(): void {
    this.resetBannerForm();
    this.activeTab = 'editor';
  }

  // ── Shared Dynamic Lookups ──────────────────────────────────────────────
  loadLookups(): void {
    this.loadCategories();
    this.bannerService.getProducts().subscribe({
      next: (prods) => (this.products = prods),
      error: () => (this.products = []),
    });
  }

  loadCategories(showToast = false): void {
    this.loadingCategories = true;
    this.bannerService.getAllCategories().subscribe({
      next: (all) => {
        this.allCategories = all;
        const parents = all.filter((c) => !c.parent_id);
        if (parents.length > 0) {
          this.categories = parents;
          this.loadingCategories = false;
          if (showToast) {
            this.snackBar.open(`Synced ${parents.length} active categories.`, 'OK', { duration: 2000 });
          }
        } else {
          this.bannerService.getActiveCategories().subscribe({
            next: (fallback) => {
              this.categories = fallback;
              this.loadingCategories = false;
              if (showToast) {
                this.snackBar.open(`Synced ${fallback.length} active categories.`, 'OK', { duration: 2000 });
              }
            },
            error: () => {
              this.categories = all;
              this.loadingCategories = false;
            },
          });
        }
      },
      error: () => {
        this.bannerService.getActiveCategories().subscribe({
          next: (fallback) => {
            this.categories = fallback;
            this.loadingCategories = false;
          },
          error: () => {
            this.loadingCategories = false;
          },
        });
      },
    });
  }

  private fetchSubcategories(parentId: number): void {
    this.loadingSubcategories = true;
    this.bannerService.getSubcategories(parentId).subscribe({
      next: (subs) => {
        if (subs.length > 0) {
          this.subcategories = subs;
        } else {
          this.subcategories = this.allCategories.filter((c) => Number(c.parent_id) === Number(parentId));
        }
        this.loadingSubcategories = false;
      },
      error: () => {
        this.subcategories = this.allCategories.filter((c) => Number(c.parent_id) === Number(parentId));
        this.loadingSubcategories = false;
      },
    });
  }

  // ── Banners List Actions ────────────────────────────────────────────────
  loadBanners(page?: number): void {
    if (page) this.filters.page = page;
    this.loadingBanners = true;
    this.bannerService.listAdmin(this.filters).subscribe({
      next: (res) => {
        this.banners = Array.isArray(res?.data) ? res.data : [];
        this.totalBanners = res?.pagination?.total ?? this.banners.length;
        this.loadingBanners = false;
      },
      error: () => {
        this.loadingBanners = false;
        this.snackBar.open('Failed to load banners.', 'Dismiss', { duration: 3000 });
      },
    });
  }

  resetFilters(): void {
    this.filters = {
      search: '',
      status: '',
      platform: '',
      category_id: '',
      sortBy: 'display_order',
      sortOrder: 'ASC',
      page: 1,
      limit: 10,
    };
    this.loadBanners(1);
  }

  onPage(event: PageEvent): void {
    this.filters.limit = event.pageSize;
    this.loadBanners(event.pageIndex + 1);
  }

  thumbUrl(b: Banner): string | null {
    return toFileUrl(b.desktop_image_url || b.mobile_image_url || b.tablet_image_url);
  }

  statusClass(status: string): string {
    switch (status) {
      case 'active':
        return 'status-active';
      case 'scheduled':
        return 'status-scheduled';
      case 'expired':
        return 'status-expired';
      default:
        return 'status-inactive';
    }
  }

  openPreview(banner: Banner): void {
    this.dialog.open(BannerPreviewDialogComponent, {
      width: '860px',
      maxWidth: '95vw',
      data: banner,
    });
  }

  toggleActive(banner: Banner): void {
    const req$ =
      banner.status === 'active'
        ? this.bannerService.deactivate(banner.id)
        : this.bannerService.activate(banner.id);

    req$.subscribe({
      next: (res) => {
        this.snackBar.open(res.message || 'Status updated.', 'OK', { duration: 2500 });
        this.loadBanners();
        this.loadAnalytics();
      },
      error: (err) => {
        this.snackBar.open(err?.error?.message || 'Failed to update status.', 'Dismiss', { duration: 3500 });
      },
    });
  }

  deleteBanner(banner: Banner): void {
    if (!confirm(`Delete banner "${banner.title}"? This action cannot be undone.`)) return;
    this.bannerService.remove(banner.id).subscribe({
      next: () => {
        this.snackBar.open('Banner deleted successfully.', 'OK', { duration: 2500 });
        if (this.editingBannerId === banner.id) {
          this.resetBannerForm();
        }
        this.loadBanners();
        this.loadAnalytics();
      },
      error: (err) => {
        this.snackBar.open(err?.error?.message || 'Failed to delete banner.', 'Dismiss', { duration: 3500 });
      },
    });
  }

  // ── Clock Timepicker Integration (Project-Native Dialog) ────────────────
  openStartTimePicker(): void {
    const current = this.bannerForm.get('start_time')?.value || '00:00';
    const ref = this.dialog.open(ClockTimepickerComponent, {
      width: '320px',
      panelClass: 'clock-dialog',
      data: { title: 'Select Start Time (UTC)', startTime: current, isRange: false },
    });
    ref.afterClosed().subscribe((result) => {
      if (result?.startTime24) {
        this.bannerForm.patchValue({ start_time: result.startTime24 });
      }
    });
  }

  openEndTimePicker(): void {
    const current = this.bannerForm.get('end_time')?.value || '23:59';
    const ref = this.dialog.open(ClockTimepickerComponent, {
      width: '320px',
      panelClass: 'clock-dialog',
      data: { title: 'Select End Time (UTC)', startTime: current, isRange: false },
    });
    ref.afterClosed().subscribe((result) => {
      if (result?.startTime24) {
        this.bannerForm.patchValue({ end_time: result.startTime24 });
      }
    });
  }

  formatTime12(time24: string | null | undefined): string {
    const [hStr, mStr] = String(time24 || '00:00').split(':');
    const h = Number(hStr) || 0;
    const m = Number(mStr) || 0;
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 || 12;
    return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${ampm}`;
  }

  private combineDateAndTimeUtc(dateVal: Date | null, timeStr: string | null): Date | null {
    if (!dateVal) return null;
    const d = new Date(dateVal);
    if (Number.isNaN(d.getTime())) return null;
    const [hStr, mStr] = String(timeStr || '00:00').split(':');
    const h = Math.min(23, Math.max(0, Number(hStr) || 0));
    const m = Math.min(59, Math.max(0, Number(mStr) || 0));
    return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), h, m, 0));
  }

  private splitUtcIso(iso: string | null): { date: Date | null; time: string } {
    if (!iso) return { date: null, time: '00:00' };
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return { date: null, time: '00:00' };
    const pad = (n: number) => String(n).padStart(2, '0');
    return {
      date: new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()),
      time: `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`,
    };
  }

  applySchedulePreset(preset: '24h' | '7d' | '30d' | 'clear'): void {
    if (preset === 'clear') {
      this.bannerForm.patchValue({
        start_date: null,
        start_time: '00:00',
        end_date: null,
        end_time: '23:59',
      });
      return;
    }

    const now = new Date();
    const startUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const pad = (n: number) => String(n).padStart(2, '0');
    const startTime = `${pad(now.getUTCHours())}:${pad(now.getUTCMinutes())}`;
    const days = preset === '24h' ? 1 : preset === '7d' ? 7 : 30;
    const endUtc = new Date(startUtc.getTime() + days * 24 * 60 * 60 * 1000);

    this.bannerForm.patchValue({
      start_date: new Date(startUtc.getUTCFullYear(), startUtc.getUTCMonth(), startUtc.getUTCDate()),
      start_time: startTime,
      end_date: new Date(endUtc.getUTCFullYear(), endUtc.getUTCMonth(), endUtc.getUTCDate()),
      end_time: '23:59',
    });
  }

  get combinedStartUtc(): Date | null {
    return this.combineDateAndTimeUtc(
      this.bannerForm.get('start_date')?.value,
      this.bannerForm.get('start_time')?.value
    );
  }

  get combinedEndUtc(): Date | null {
    return this.combineDateAndTimeUtc(
      this.bannerForm.get('end_date')?.value,
      this.bannerForm.get('end_time')?.value
    );
  }

  get scheduleError(): string | null {
    const start = this.combinedStartUtc;
    const end = this.combinedEndUtc;
    if (start && end && end.getTime() <= start.getTime()) {
      return 'End date & time must be later than Start date & time (UTC).';
    }
    return null;
  }

  get scheduleDurationLabel(): string | null {
    const start = this.combinedStartUtc;
    const end = this.combinedEndUtc;
    if (!start || !end || end.getTime() <= start.getTime()) return null;
    const diffMs = end.getTime() - start.getTime();
    const totalHours = Math.floor(diffMs / (1000 * 60 * 60));
    const days = Math.floor(totalHours / 24);
    const hours = totalHours % 24;
    if (days > 0) return `${days}d ${hours}h`;
    const mins = Math.round((diffMs % (1000 * 60 * 60)) / (1000 * 60));
    return `${hours}h ${mins}m`;
  }

  // ── Create / Edit Editor Actions ────────────────────────────────────────
  editBanner(banner: Banner): void {
    this.startEditById(banner.id);
  }

  private startEditById(id: number): void {
    this.isEditMode = true;
    this.editingBannerId = id;
    this.activeTab = 'editor';
    this.loadingEditBanner = true;

    this.bannerService.getById(id).subscribe({
      next: (res) => {
        const b = res.data;
        if (b.primary_category_id) {
          this.fetchSubcategories(b.primary_category_id);
        } else {
          this.subcategories = [];
        }

        const startSplit = this.splitUtcIso(b.start_date);
        const endSplit = this.splitUtcIso(b.end_date);

        this.bannerForm.patchValue({
          title: b.title,
          description: b.description || '',
          desktop_image_url: b.desktop_image_url || '',
          mobile_image_url: b.mobile_image_url || '',
          tablet_image_url: b.tablet_image_url || '',
          banner_type: b.banner_type,
          redirect_type: b.redirect_type,
          redirect_target_id: b.redirect_target_id,
          redirect_url: b.redirect_url || '',
          primary_category_id: b.primary_category_id,
          subcategory_id: b.subcategory_id,
          display_platform: b.display_platform,
          display_order: b.display_order,
          start_date: startSplit.date,
          start_time: startSplit.time,
          end_date: endSplit.date,
          end_time: b.end_date ? endSplit.time : '23:59',
          status: b.status === 'expired' ? 'inactive' : b.status,
          campaign_name: b.campaign_name || '',
          internal_ref: b.internal_ref || '',
        });
        this.loadingEditBanner = false;
      },
      error: () => {
        this.loadingEditBanner = false;
        this.snackBar.open('Failed to load banner details.', 'Dismiss', { duration: 3000 });
        this.resetBannerForm();
        this.activeTab = 'banners';
      },
    });
  }

  resetBannerForm(): void {
    this.isEditMode = false;
    this.editingBannerId = null;
    this.subcategories = [];
    this.bannerForm.reset({
      title: '',
      description: '',
      desktop_image_url: '',
      mobile_image_url: '',
      tablet_image_url: '',
      banner_type: 'promotional',
      redirect_type: 'category',
      redirect_target_id: null,
      redirect_url: '',
      primary_category_id: null,
      subcategory_id: null,
      display_platform: 'both',
      display_order: 0,
      start_date: null,
      start_time: '00:00',
      end_date: null,
      end_time: '23:59',
      status: 'active',
      campaign_name: '',
      internal_ref: '',
    });
  }

  onCategoryChange(catId: number | null): void {
    this.bannerForm.patchValue({ subcategory_id: null });
    this.subcategories = [];
    if (catId) {
      this.fetchSubcategories(catId);
      if (this.bannerForm.get('redirect_type')?.value === 'category') {
        this.bannerForm.patchValue({ redirect_target_id: catId });
      }
    }
  }

  onRedirectTypeChange(rType: BannerRedirectType): void {
    if (rType === 'category') {
      this.bannerForm.patchValue({
        redirect_target_id: this.bannerForm.get('primary_category_id')?.value,
        redirect_url: '',
      });
    } else if (rType === 'subcategory') {
      this.bannerForm.patchValue({
        redirect_target_id: this.bannerForm.get('subcategory_id')?.value,
        redirect_url: '',
      });
    } else if (rType === 'product') {
      this.bannerForm.patchValue({ redirect_target_id: null, redirect_url: '' });
    } else {
      this.bannerForm.patchValue({ redirect_target_id: null });
    }
  }

  getPreviewUrl(controlName: string): string | null {
    return toFileUrl(this.bannerForm.get(controlName)?.value);
  }

  get editorLivePreviewImage(): string | null {
    if (this.editorPreviewMode === 'mobile') {
      return toFileUrl(
        this.bannerForm.get('mobile_image_url')?.value ||
          this.bannerForm.get('tablet_image_url')?.value ||
          this.bannerForm.get('desktop_image_url')?.value
      );
    }
    return toFileUrl(
      this.bannerForm.get('desktop_image_url')?.value ||
        this.bannerForm.get('tablet_image_url')?.value ||
        this.bannerForm.get('mobile_image_url')?.value
    );
  }

  get allowedFormatsList(): string[] {
    return String(this.settingsForm.get('allowed_formats')?.value || '')
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);
  }

  get autoplaySecondsLabel(): string {
    const ms = Number(this.settingsForm.get('autoplay_interval_ms')?.value) || 4500;
    return `${(ms / 1000).toFixed(1)}s`;
  }

  get cacheTtlLabel(): string {
    const sec = Number(this.settingsForm.get('cache_ttl_seconds')?.value) || 60;
    if (sec >= 60) {
      const m = sec / 60;
      return Number.isInteger(m) ? `${m}m` : `${sec}s`;
    }
    return `${sec}s`;
  }

  readonly allSupportedFormats = ['jpeg', 'jpg', 'png', 'webp', 'avif'];

  setSettingValue(control: string, value: string | number): void {
    this.settingsForm.patchValue({ [control]: String(value) });
    this.settingsForm.markAsDirty();
  }

  isFormatEnabled(fmt: string): boolean {
    const current = String(this.settingsForm.get('allowed_formats')?.value || '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    return current.includes(fmt.toLowerCase());
  }

  toggleFormat(fmt: string): void {
    const current = new Set(
      String(this.settingsForm.get('allowed_formats')?.value || '')
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean)
    );
    if (current.has(fmt)) {
      if (current.size > 1) current.delete(fmt);
    } else {
      current.add(fmt);
    }
    this.settingsForm.patchValue({ allowed_formats: Array.from(current).join(',') });
    this.settingsForm.markAsDirty();
  }

  get selectedCategoryName(): string {
    const id = this.bannerForm.get('primary_category_id')?.value;
    if (!id) return 'None';
    return this.categories.find((c) => Number(c.id) === Number(id))?.name || `Category #${id}`;
  }

  onFileSelected(event: Event, variant: 'desktop' | 'mobile' | 'tablet'): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) this.uploadImage(file, variant);
  }

  onFileDrop(event: DragEvent, variant: 'desktop' | 'mobile' | 'tablet'): void {
    event.preventDefault();
    const file = event.dataTransfer?.files?.[0];
    if (file) this.uploadImage(file, variant);
  }

  private uploadImage(file: File, variant: 'desktop' | 'mobile' | 'tablet'): void {
    const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/avif'];
    if (!allowed.includes(file.type)) {
      this.snackBar.open('Unsupported format. Use JPEG, PNG, WebP, or AVIF.', 'Dismiss', { duration: 4000 });
      return;
    }
    const maxMb = Number(this.settingsForm.get('max_upload_mb')?.value) || 5;
    if (file.size > maxMb * 1024 * 1024) {
      this.snackBar.open(`Image must be ${maxMb}MB or smaller.`, 'Dismiss', { duration: 4000 });
      return;
    }

    this.uploading[variant] = true;
    this.bannerService.uploadImage(file, variant).subscribe({
      next: (res) => {
        this.uploading[variant] = false;
        const controlName =
          variant === 'desktop'
            ? 'desktop_image_url'
            : variant === 'mobile'
            ? 'mobile_image_url'
            : 'tablet_image_url';
        this.bannerForm.patchValue({ [controlName]: res.data.url });
        this.snackBar.open(`${variant} image uploaded and optimized.`, 'OK', { duration: 2500 });
      },
      error: (err) => {
        this.uploading[variant] = false;
        this.snackBar.open(err?.error?.message || 'Upload failed.', 'Dismiss', { duration: 4000 });
      },
    });
  }

  clearImage(controlName: string): void {
    this.bannerForm.patchValue({ [controlName]: '' });
  }

  saveBanner(): void {
    if (this.bannerForm.invalid) {
      this.bannerForm.markAllAsTouched();
      return;
    }
    if (this.scheduleError) {
      this.snackBar.open(this.scheduleError, 'Dismiss', { duration: 4000 });
      return;
    }

    const raw = this.bannerForm.value;
    const startUtc = this.combineDateAndTimeUtc(raw.start_date, raw.start_time);
    const endUtc = this.combineDateAndTimeUtc(raw.end_date, raw.end_time);

    const payload: BannerPayload = {
      title: raw.title,
      description: raw.description || null,
      desktop_image_url: raw.desktop_image_url || null,
      mobile_image_url: raw.mobile_image_url || null,
      tablet_image_url: raw.tablet_image_url || null,
      banner_type: raw.banner_type,
      redirect_type: raw.redirect_type,
      redirect_target_id: raw.redirect_target_id ? Number(raw.redirect_target_id) : null,
      redirect_url: raw.redirect_url || null,
      primary_category_id: raw.primary_category_id ? Number(raw.primary_category_id) : null,
      subcategory_id: raw.subcategory_id ? Number(raw.subcategory_id) : null,
      display_platform: raw.display_platform,
      display_order: Number(raw.display_order || 0),
      start_date: startUtc ? startUtc.toISOString() : null,
      end_date: endUtc ? endUtc.toISOString() : null,
      status: raw.status,
      campaign_name: raw.campaign_name || null,
      internal_ref: raw.internal_ref || null,
    };

    this.savingBanner = true;
    const req$ =
      this.isEditMode && this.editingBannerId
        ? this.bannerService.update(this.editingBannerId, payload)
        : this.bannerService.create(payload);

    req$.subscribe({
      next: () => {
        this.savingBanner = false;
        this.snackBar.open(
          this.isEditMode ? 'Banner updated successfully.' : 'Banner created successfully.',
          'OK',
          { duration: 3000 }
        );
        this.resetBannerForm();
        this.activeTab = 'banners';
        this.loadBanners(1);
        this.loadAnalytics();
        this.router.navigate(['/marketing/banners']);
      },
      error: (err) => {
        this.savingBanner = false;
        this.snackBar.open(err?.error?.message || 'Failed to save banner.', 'Dismiss', { duration: 4500 });
      },
    });
  }

  // ── Analytics Actions ───────────────────────────────────────────────────
  loadAnalytics(): void {
    this.loadingAnalytics = true;
    const startIso = this.analyticsStartDate
      ? new Date(this.analyticsStartDate).toISOString().slice(0, 10)
      : undefined;
    const endIso = this.analyticsEndDate
      ? new Date(this.analyticsEndDate).toISOString().slice(0, 10)
      : undefined;

    this.analyticsService.getDashboardAnalytics(startIso, endIso).subscribe({
      next: (res) => {
        this.analytics = res?.data ?? null;
        this.loadingAnalytics = false;
      },
      error: () => {
        this.loadingAnalytics = false;
      },
    });
  }

  exportAnalyticsCsv(): void {
    if (this.analytics) {
      this.analyticsService.exportAnalyticsCsv(this.analytics);
    }
  }

  // ── Settings Actions ────────────────────────────────────────────────────
  loadSettings(): void {
    this.loadingSettings = true;
    this.bannerService.getSettings().subscribe({
      next: (res) => {
        if (res?.data) {
          this.settingsForm.patchValue(res.data);
        }
        this.loadingSettings = false;
      },
      error: () => {
        this.loadingSettings = false;
      },
    });
  }

  saveSettings(): void {
    if (this.settingsForm.invalid) return;
    this.savingSettings = true;
    this.bannerService.updateSettings(this.settingsForm.value).subscribe({
      next: () => {
        this.savingSettings = false;
        this.snackBar.open('Banner settings saved successfully.', 'OK', { duration: 3000 });
      },
      error: (err) => {
        this.savingSettings = false;
        this.snackBar.open(err?.error?.message || 'Failed to save settings.', 'Dismiss', { duration: 4000 });
      },
    });
  }
}
