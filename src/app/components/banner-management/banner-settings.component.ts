import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { BannerService } from 'src/app/services/banner.service';

@Component({
  selector: 'app-banner-settings',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatSnackBarModule,
  ],
  template: `
    <div class="p-4 max-w-3xl space-y-4">
      <div class="flex items-center justify-between">
        <div>
          <h1 class="text-2xl font-bold m-0">Banner Settings</h1>
          <p class="text-sm text-gray-500 m-0">Configure upload constraints, carousel defaults, caching, and impression thresholds.</p>
        </div>
        <button mat-stroked-button routerLink="/marketing/banners">
          <mat-icon class="mr-1">arrow_back</mat-icon> Back
        </button>
      </div>

      <mat-card class="p-6">
        <form [formGroup]="form" (ngSubmit)="save()" class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <mat-form-field appearance="outline">
            <mat-label>Max Upload Size (MB)</mat-label>
            <input matInput type="number" formControlName="max_upload_mb" min="1" max="20" />
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Default Autoplay Interval (ms)</mat-label>
            <input matInput type="number" formControlName="autoplay_interval_ms" min="2000" max="15000" />
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Impression Visibility Threshold (%)</mat-label>
            <input matInput type="number" formControlName="impression_threshold_pct" min="10" max="100" />
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Public API Cache TTL (seconds)</mat-label>
            <input matInput type="number" formControlName="cache_ttl_seconds" min="10" max="3600" />
          </mat-form-field>

          <mat-form-field appearance="outline" class="md:col-span-2">
            <mat-label>Allowed Image Formats (comma-separated)</mat-label>
            <input matInput formControlName="allowed_formats" />
          </mat-form-field>

          <div class="md:col-span-2 flex justify-end gap-2">
            <button mat-flat-button color="primary" type="submit" [disabled]="form.invalid || saving">
              <mat-icon class="mr-1">save</mat-icon> {{ saving ? 'Saving...' : 'Save Settings' }}
            </button>
          </div>
        </form>
      </mat-card>
    </div>
  `,
})
export class BannerSettingsComponent implements OnInit {
  form: FormGroup;
  saving = false;

  constructor(
    private fb: FormBuilder,
    private bannerService: BannerService,
    private snackBar: MatSnackBar
  ) {
    this.form = this.fb.group({
      max_upload_mb: ['5', [Validators.required, Validators.min(1), Validators.max(20)]],
      autoplay_interval_ms: ['4500', [Validators.required, Validators.min(2000)]],
      impression_threshold_pct: ['50', [Validators.required, Validators.min(10), Validators.max(100)]],
      cache_ttl_seconds: ['60', [Validators.required, Validators.min(10)]],
      allowed_formats: ['jpeg,jpg,png,webp,avif', Validators.required],
    });
  }

  ngOnInit(): void {
    this.bannerService.getSettings().subscribe({
      next: (res) => {
        if (res?.data) this.form.patchValue(res.data);
      },
    });
  }

  save(): void {
    if (this.form.invalid) return;
    this.saving = true;
    this.bannerService.updateSettings(this.form.value).subscribe({
      next: () => {
        this.saving = false;
        this.snackBar.open('Banner settings saved successfully.', 'OK', { duration: 3000 });
      },
      error: (err) => {
        this.saving = false;
        this.snackBar.open(err?.error?.message || 'Failed to save settings.', 'Dismiss', { duration: 4000 });
      },
    });
  }
}
