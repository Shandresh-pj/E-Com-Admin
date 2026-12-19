import { Component, Inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIconModule } from '@angular/material/icon';
import { Banner } from 'src/app/models/banner.model';
import { DynamicBannerComponent } from 'src/app/shared/dynamic-banner/dynamic-banner.component';

@Component({
  selector: 'app-banner-preview-dialog',
  standalone: true,
  imports: [
    CommonModule,
    MatDialogModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatIconModule,
    DynamicBannerComponent,
  ],
  template: `
    <div class="p-4">
      <div class="flex items-center justify-between gap-4 mb-4">
        <div>
          <h2 class="text-lg font-bold m-0">Banner Live Preview</h2>
          <p class="text-sm text-gray-500 m-0">{{ data.title }} ({{ data.display_platform | uppercase }})</p>
        </div>
        <mat-button-toggle-group
          [value]="previewPlatform"
          (change)="previewPlatform = $event.value"
          aria-label="Preview platform"
        >
          <mat-button-toggle value="web">
            <mat-icon class="mr-1">desktop_windows</mat-icon> Web
          </mat-button-toggle>
          <mat-button-toggle value="mobile">
            <mat-icon class="mr-1">smartphone</mat-icon> Mobile
          </mat-button-toggle>
        </mat-button-toggle-group>
      </div>

      <div
        class="mx-auto transition-all"
        [style.maxWidth]="previewPlatform === 'mobile' ? '390px' : '100%'"
      >
        <app-dynamic-banner
          [platform]="previewPlatform"
          [bannersOverride]="[data]"
          [autoPlay]="false"
          [trackAnalytics]="false"
          [height]="previewPlatform === 'mobile' ? '220px' : '340px'"
        ></app-dynamic-banner>
      </div>

      <div class="grid grid-cols-2 md:grid-cols-4 gap-3 mt-4 text-xs text-gray-600">
        <div class="p-2 rounded bg-gray-50">
          <div class="font-semibold text-gray-800">Status</div>
          <div>{{ data.status | uppercase }}</div>
        </div>
        <div class="p-2 rounded bg-gray-50">
          <div class="font-semibold text-gray-800">Redirect</div>
          <div>{{ data.redirect_type }} → {{ data.destination_label || data.redirect_url || 'N/A' }}</div>
        </div>
        <div class="p-2 rounded bg-gray-50">
          <div class="font-semibold text-gray-800">Start (UTC)</div>
          <div>{{ data.start_date ? (data.start_date | date: 'medium':'UTC') : 'Immediate' }}</div>
        </div>
        <div class="p-2 rounded bg-gray-50">
          <div class="font-semibold text-gray-800">End (UTC)</div>
          <div>{{ data.end_date ? (data.end_date | date: 'medium':'UTC') : 'No expiry' }}</div>
        </div>
      </div>

      <div class="flex justify-end mt-4">
        <button mat-flat-button color="primary" (click)="dialogRef.close()">Close</button>
      </div>
    </div>
  `,
})
export class BannerPreviewDialogComponent {
  previewPlatform: 'web' | 'mobile';

  constructor(
    @Inject(MAT_DIALOG_DATA) public data: Banner,
    public dialogRef: MatDialogRef<BannerPreviewDialogComponent>
  ) {
    this.previewPlatform = data.display_platform === 'mobile' ? 'mobile' : 'web';
  }
}
