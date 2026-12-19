import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import {
  Banner,
  BannerAnalyticsSummary,
  BannerCategoryOption,
  BannerQueryParams,
} from 'src/app/models/banner.model';
import { BannerService } from 'src/app/services/banner.service';
import { BannerAnalyticsService } from 'src/app/services/banner-analytics.service';
import { BannerPreviewDialogComponent } from './banner-preview-dialog.component';
import { toFileUrl } from 'src/utils/file-url';

@Component({
  selector: 'app-banner-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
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
    MatDialogModule,
    MatSnackBarModule,
    MatTooltipModule,
  ],
  template: `
    <div class="p-4 space-y-5">
      <!-- Header -->
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 class="text-2xl font-bold m-0">Banner Management</h1>
          <p class="text-sm text-gray-500 m-0">
            Centralized banner control for Angular Web and React Native Mobile apps.
          </p>
        </div>
        <div class="flex flex-wrap gap-2">
          <button mat-stroked-button routerLink="/marketing/banners/analytics">
            <mat-icon class="mr-1">analytics</mat-icon> Analytics
          </button>
          <button mat-stroked-button routerLink="/marketing/banners/settings">
            <mat-icon class="mr-1">settings</mat-icon> Settings
          </button>
          <button mat-flat-button color="primary" routerLink="/marketing/banners/create">
            <mat-icon class="mr-1">add</mat-icon> Create Banner
          </button>
        </div>
      </div>

      <!-- KPI Cards -->
      <div class="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3" *ngIf="overview">
        <mat-card class="p-3">
          <div class="text-[11px] uppercase text-gray-500 font-semibold">Total</div>
          <div class="text-xl font-bold">{{ overview.total_banners }}</div>
        </mat-card>
        <mat-card class="p-3">
          <div class="text-[11px] uppercase text-emerald-600 font-semibold">Active</div>
          <div class="text-xl font-bold text-emerald-700">{{ overview.active_banners }}</div>
        </mat-card>
        <mat-card class="p-3">
          <div class="text-[11px] uppercase text-gray-500 font-semibold">Inactive</div>
          <div class="text-xl font-bold">{{ overview.inactive_banners }}</div>
        </mat-card>
        <mat-card class="p-3">
          <div class="text-[11px] uppercase text-blue-600 font-semibold">Scheduled</div>
          <div class="text-xl font-bold text-blue-700">{{ overview.scheduled_banners }}</div>
        </mat-card>
        <mat-card class="p-3">
          <div class="text-[11px] uppercase text-amber-600 font-semibold">Expired</div>
          <div class="text-xl font-bold text-amber-700">{{ overview.expired_banners }}</div>
        </mat-card>
        <mat-card class="p-3">
          <div class="text-[11px] uppercase text-gray-500 font-semibold">Impressions</div>
          <div class="text-xl font-bold">{{ overview.total_impressions | number }}</div>
        </mat-card>
        <mat-card class="p-3">
          <div class="text-[11px] uppercase text-gray-500 font-semibold">Clicks</div>
          <div class="text-xl font-bold">{{ overview.total_clicks | number }}</div>
        </mat-card>
        <mat-card class="p-3">
          <div class="text-[11px] uppercase text-indigo-600 font-semibold">CTR</div>
          <div class="text-xl font-bold text-indigo-700">{{ overview.overall_ctr }}%</div>
        </mat-card>
      </div>

      <!-- Filters -->
      <mat-card class="p-4">
        <div class="grid grid-cols-1 md:grid-cols-6 gap-3 items-center">
          <mat-form-field appearance="outline" subscriptSizing="dynamic" class="md:col-span-2">
            <mat-label>Search title, campaign or ref</mat-label>
            <input matInput [(ngModel)]="filters.search" (keyup.enter)="reload(1)" />
            <mat-icon matSuffix>search</mat-icon>
          </mat-form-field>

          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>Status</mat-label>
            <mat-select [(ngModel)]="filters.status" (selectionChange)="reload(1)">
              <mat-option value="">All Statuses</mat-option>
              <mat-option value="active">Active</mat-option>
              <mat-option value="inactive">Inactive</mat-option>
              <mat-option value="scheduled">Scheduled</mat-option>
              <mat-option value="expired">Expired</mat-option>
            </mat-select>
          </mat-form-field>

          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>Platform</mat-label>
            <mat-select [(ngModel)]="filters.platform" (selectionChange)="reload(1)">
              <mat-option value="">All Platforms</mat-option>
              <mat-option value="both">Both</mat-option>
              <mat-option value="web">Web Only</mat-option>
              <mat-option value="mobile">Mobile Only</mat-option>
            </mat-select>
          </mat-form-field>

          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>Category</mat-label>
            <mat-select [(ngModel)]="filters.category_id" (selectionChange)="reload(1)">
              <mat-option value="">All Categories</mat-option>
              <mat-option *ngFor="let c of categories" [value]="c.id">{{ c.name }}</mat-option>
            </mat-select>
          </mat-form-field>

          <div class="flex gap-2">
            <button mat-flat-button color="primary" (click)="reload(1)">Filter</button>
            <button mat-stroked-button (click)="resetFilters()">Reset</button>
          </div>
        </div>
      </mat-card>

      <!-- Table -->
      <mat-card class="overflow-hidden">
        <mat-progress-bar *ngIf="loading" mode="indeterminate"></mat-progress-bar>
        <div class="overflow-x-auto">
          <table mat-table [dataSource]="banners" class="w-full">
            <ng-container matColumnDef="preview">
              <th mat-header-cell *matHeaderCellDef>Banner</th>
              <td mat-cell *matCellDef="let b" class="py-2">
                <div class="flex items-center gap-3">
                  <img
                    *ngIf="thumbUrl(b) as url; else noImg"
                    [src]="url"
                    [alt]="b.title"
                    class="w-20 h-12 rounded object-cover border"
                  />
                  <ng-template #noImg>
                    <div class="w-20 h-12 rounded bg-gray-100 flex items-center justify-center text-gray-400">
                      <mat-icon>image</mat-icon>
                    </div>
                  </ng-template>
                  <div>
                    <div class="font-semibold text-sm">{{ b.title }}</div>
                    <div class="text-xs text-gray-500">{{ b.campaign_name || b.banner_type }}</div>
                  </div>
                </div>
              </td>
            </ng-container>

            <ng-container matColumnDef="platform">
              <th mat-header-cell *matHeaderCellDef>Platform</th>
              <td mat-cell *matCellDef="let b">
                <span class="px-2 py-1 rounded text-xs font-semibold bg-slate-100 text-slate-700">
                  {{ b.display_platform | uppercase }}
                </span>
              </td>
            </ng-container>

            <ng-container matColumnDef="destination">
              <th mat-header-cell *matHeaderCellDef>Destination</th>
              <td mat-cell *matCellDef="let b" class="text-xs">
                <div class="font-semibold">{{ b.redirect_type }}</div>
                <div class="text-gray-500">{{ b.destination_label || b.redirect_url || '—' }}</div>
              </td>
            </ng-container>

            <ng-container matColumnDef="order">
              <th mat-header-cell *matHeaderCellDef>Order</th>
              <td mat-cell *matCellDef="let b">{{ b.display_order }}</td>
            </ng-container>

            <ng-container matColumnDef="schedule">
              <th mat-header-cell *matHeaderCellDef>Schedule (UTC)</th>
              <td mat-cell *matCellDef="let b" class="text-xs text-gray-600">
                <div>Start: {{ b.start_date ? (b.start_date | date: 'short':'UTC') : 'Now' }}</div>
                <div>End: {{ b.end_date ? (b.end_date | date: 'short':'UTC') : '∞' }}</div>
              </td>
            </ng-container>

            <ng-container matColumnDef="status">
              <th mat-header-cell *matHeaderCellDef>Status</th>
              <td mat-cell *matCellDef="let b">
                <span class="px-2.5 py-1 rounded-full text-xs font-bold" [ngClass]="statusClass(b.status)">
                  {{ b.status | uppercase }}
                </span>
              </td>
            </ng-container>

            <ng-container matColumnDef="actions">
              <th mat-header-cell *matHeaderCellDef class="text-right">Actions</th>
              <td mat-cell *matCellDef="let b" class="text-right whitespace-nowrap">
                <button mat-icon-button matTooltip="Preview" (click)="openPreview(b)">
                  <mat-icon>visibility</mat-icon>
                </button>
                <button
                  mat-icon-button
                  [matTooltip]="b.status === 'active' ? 'Deactivate' : 'Activate'"
                  (click)="toggleActive(b)"
                >
                  <mat-icon [color]="b.status === 'active' ? 'warn' : 'primary'">
                    {{ b.status === 'active' ? 'pause_circle' : 'play_circle' }}
                  </mat-icon>
                </button>
                <button mat-icon-button matTooltip="Edit" [routerLink]="['/marketing/banners/edit', b.id]">
                  <mat-icon>edit</mat-icon>
                </button>
                <button mat-icon-button matTooltip="Delete" color="warn" (click)="deleteBanner(b)">
                  <mat-icon>delete</mat-icon>
                </button>
              </td>
            </ng-container>

            <tr mat-header-row *matHeaderRowDef="columns"></tr>
            <tr mat-row *matRowDef="let row; columns: columns"></tr>
          </table>

          <div *ngIf="!loading && banners.length === 0" class="text-center py-10 text-gray-500 text-sm">
            No banners match your filters. Click <strong>Create Banner</strong> to add one.
          </div>
        </div>

        <mat-paginator
          [length]="total"
          [pageSize]="filters.limit || 20"
          [pageIndex]="(filters.page || 1) - 1"
          [pageSizeOptions]="[10, 20, 50]"
          (page)="onPage($event)"
        ></mat-paginator>
      </mat-card>
    </div>
  `,
})
export class BannerDashboardComponent implements OnInit {
  banners: Banner[] = [];
  categories: BannerCategoryOption[] = [];
  overview: BannerAnalyticsSummary['overview'] | null = null;
  loading = false;
  total = 0;

  columns = ['preview', 'platform', 'destination', 'order', 'schedule', 'status', 'actions'];

  filters: BannerQueryParams = {
    search: '',
    status: '',
    platform: '',
    category_id: '',
    sortBy: 'display_order',
    sortOrder: 'ASC',
    page: 1,
    limit: 20,
  };

  constructor(
    private bannerService: BannerService,
    private analyticsService: BannerAnalyticsService,
    private dialog: MatDialog,
    private snackBar: MatSnackBar
  ) {}

  ngOnInit(): void {
    this.bannerService.getActiveCategories().subscribe((cats) => (this.categories = cats));
    this.loadOverview();
    this.reload(1);
  }

  loadOverview(): void {
    this.analyticsService.getDashboardAnalytics().subscribe({
      next: (res) => {
        this.overview = res?.data?.overview ?? null;
      },
      error: () => {},
    });
  }

  reload(page?: number): void {
    if (page) this.filters.page = page;
    this.loading = true;
    this.bannerService.listAdmin(this.filters).subscribe({
      next: (res) => {
        this.banners = Array.isArray(res?.data) ? res.data : [];
        this.total = res?.pagination?.total ?? this.banners.length;
        this.loading = false;
      },
      error: () => {
        this.loading = false;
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
      limit: 20,
    };
    this.reload(1);
  }

  onPage(event: PageEvent): void {
    this.filters.limit = event.pageSize;
    this.reload(event.pageIndex + 1);
  }

  thumbUrl(b: Banner): string | null {
    return toFileUrl(b.desktop_image_url || b.mobile_image_url || b.tablet_image_url);
  }

  statusClass(status: string): string {
    switch (status) {
      case 'active':
        return 'bg-emerald-100 text-emerald-800';
      case 'scheduled':
        return 'bg-blue-100 text-blue-800';
      case 'expired':
        return 'bg-amber-100 text-amber-800';
      default:
        return 'bg-gray-200 text-gray-700';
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
        this.reload();
        this.loadOverview();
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
        this.snackBar.open('Banner deleted.', 'OK', { duration: 2500 });
        this.reload();
        this.loadOverview();
      },
      error: (err) => {
        this.snackBar.open(err?.error?.message || 'Failed to delete banner.', 'Dismiss', { duration: 3500 });
      },
    });
  }
}
