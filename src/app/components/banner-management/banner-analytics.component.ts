import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { BannerAnalyticsSummary } from 'src/app/models/banner.model';
import { BannerAnalyticsService } from 'src/app/services/banner-analytics.service';

@Component({
  selector: 'app-banner-analytics',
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
    MatProgressBarModule,
    MatTableModule,
  ],
  template: `
    <div class="p-4 space-y-5">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 class="text-2xl font-bold m-0">Banner Analytics</h1>
          <p class="text-sm text-gray-500 m-0">Track impressions, clicks, CTR, platform and campaign performance.</p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <mat-form-field appearance="outline" subscriptSizing="dynamic" class="w-40">
            <mat-label>Start Date</mat-label>
            <input matInput type="date" [(ngModel)]="startDate" />
          </mat-form-field>
          <mat-form-field appearance="outline" subscriptSizing="dynamic" class="w-40">
            <mat-label>End Date</mat-label>
            <input matInput type="date" [(ngModel)]="endDate" />
          </mat-form-field>
          <button mat-flat-button color="primary" (click)="load()">Apply</button>
          <button mat-stroked-button (click)="exportCsv()" [disabled]="!summary">
            <mat-icon class="mr-1">download</mat-icon> Export CSV
          </button>
          <button mat-stroked-button routerLink="/marketing/banners">
            <mat-icon class="mr-1">arrow_back</mat-icon> Back
          </button>
        </div>
      </div>

      <mat-progress-bar *ngIf="loading" mode="indeterminate"></mat-progress-bar>

      <div *ngIf="summary" class="space-y-5">
        <!-- Overview KPI Cards -->
        <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
          <mat-card class="p-4">
            <div class="text-xs text-gray-500 uppercase font-semibold">Total Impressions</div>
            <div class="text-2xl font-bold mt-1">{{ summary.overview.total_impressions | number }}</div>
          </mat-card>
          <mat-card class="p-4">
            <div class="text-xs text-gray-500 uppercase font-semibold">Total Clicks</div>
            <div class="text-2xl font-bold mt-1 text-blue-600">{{ summary.overview.total_clicks | number }}</div>
          </mat-card>
          <mat-card class="p-4">
            <div class="text-xs text-gray-500 uppercase font-semibold">Overall CTR</div>
            <div class="text-2xl font-bold mt-1 text-emerald-600">{{ summary.overview.overall_ctr }}%</div>
          </mat-card>
          <mat-card class="p-4">
            <div class="text-xs text-gray-500 uppercase font-semibold">Active Banners</div>
            <div class="text-2xl font-bold mt-1">{{ summary.overview.active_banners }} / {{ summary.overview.total_banners }}</div>
          </mat-card>
        </div>

        <!-- Platform Breakdown -->
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <mat-card class="p-4">
            <h3 class="text-base font-bold mb-2 flex items-center gap-2">
              <mat-icon>desktop_windows</mat-icon> Web Performance
            </h3>
            <div class="grid grid-cols-3 gap-2 text-center">
              <div class="bg-gray-50 rounded p-3">
                <div class="text-xs text-gray-500">Impressions</div>
                <div class="text-lg font-bold">{{ summary.platform_performance.web.impressions | number }}</div>
              </div>
              <div class="bg-gray-50 rounded p-3">
                <div class="text-xs text-gray-500">Clicks</div>
                <div class="text-lg font-bold">{{ summary.platform_performance.web.clicks | number }}</div>
              </div>
              <div class="bg-gray-50 rounded p-3">
                <div class="text-xs text-gray-500">CTR</div>
                <div class="text-lg font-bold text-emerald-600">{{ summary.platform_performance.web.ctr }}%</div>
              </div>
            </div>
          </mat-card>

          <mat-card class="p-4">
            <h3 class="text-base font-bold mb-2 flex items-center gap-2">
              <mat-icon>smartphone</mat-icon> Mobile Performance
            </h3>
            <div class="grid grid-cols-3 gap-2 text-center">
              <div class="bg-gray-50 rounded p-3">
                <div class="text-xs text-gray-500">Impressions</div>
                <div class="text-lg font-bold">{{ summary.platform_performance.mobile.impressions | number }}</div>
              </div>
              <div class="bg-gray-50 rounded p-3">
                <div class="text-xs text-gray-500">Clicks</div>
                <div class="text-lg font-bold">{{ summary.platform_performance.mobile.clicks | number }}</div>
              </div>
              <div class="bg-gray-50 rounded p-3">
                <div class="text-xs text-gray-500">CTR</div>
                <div class="text-lg font-bold text-emerald-600">{{ summary.platform_performance.mobile.ctr }}%</div>
              </div>
            </div>
          </mat-card>
        </div>

        <!-- Per-Banner Table -->
        <mat-card class="p-4">
          <h3 class="text-base font-bold mb-3">Banner Performance Breakdown</h3>
          <div class="overflow-x-auto">
            <table mat-table [dataSource]="summary.banners" class="w-full">
              <ng-container matColumnDef="title">
                <th mat-header-cell *matHeaderCellDef>Banner</th>
                <td mat-cell *matCellDef="let row" class="font-medium">{{ row.title }}</td>
              </ng-container>
              <ng-container matColumnDef="campaign">
                <th mat-header-cell *matHeaderCellDef>Campaign</th>
                <td mat-cell *matCellDef="let row">{{ row.campaign_name || '—' }}</td>
              </ng-container>
              <ng-container matColumnDef="status">
                <th mat-header-cell *matHeaderCellDef>Status</th>
                <td mat-cell *matCellDef="let row">{{ row.status | uppercase }}</td>
              </ng-container>
              <ng-container matColumnDef="impressions">
                <th mat-header-cell *matHeaderCellDef>Impressions</th>
                <td mat-cell *matCellDef="let row">{{ row.impressions | number }}</td>
              </ng-container>
              <ng-container matColumnDef="clicks">
                <th mat-header-cell *matHeaderCellDef>Clicks</th>
                <td mat-cell *matCellDef="let row">{{ row.clicks | number }}</td>
              </ng-container>
              <ng-container matColumnDef="ctr">
                <th mat-header-cell *matHeaderCellDef>CTR</th>
                <td mat-cell *matCellDef="let row" class="font-semibold text-emerald-700">{{ row.ctr }}%</td>
              </ng-container>

              <tr mat-header-row *matHeaderRowDef="displayedCols"></tr>
              <tr mat-row *matRowDef="let row; columns: displayedCols"></tr>
            </table>
            <div *ngIf="summary.banners.length === 0" class="text-center py-8 text-gray-500 text-sm">
              No analytics events recorded yet for this period.
            </div>
          </div>
        </mat-card>
      </div>
    </div>
  `,
})
export class BannerAnalyticsComponent implements OnInit {
  summary: BannerAnalyticsSummary | null = null;
  loading = false;
  startDate = '';
  endDate = '';
  displayedCols = ['title', 'campaign', 'status', 'impressions', 'clicks', 'ctr'];

  constructor(private analyticsService: BannerAnalyticsService) {}

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    this.analyticsService
      .getDashboardAnalytics(this.startDate || undefined, this.endDate || undefined)
      .subscribe({
        next: (res) => {
          this.summary = res?.data ?? null;
          this.loading = false;
        },
        error: () => {
          this.loading = false;
        },
      });
  }

  exportCsv(): void {
    if (this.summary) {
      this.analyticsService.exportAnalyticsCsv(this.summary);
    }
  }
}
