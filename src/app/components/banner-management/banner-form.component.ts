import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import {
  BannerCategoryOption,
  BannerDisplayPlatform,
  BannerPayload,
  BannerProductOption,
  BannerRedirectType,
  BannerStatus,
  BannerType,
} from 'src/app/models/banner.model';
import { BannerService } from 'src/app/services/banner.service';
import { toFileUrl } from 'src/utils/file-url';

@Component({
  selector: 'app-banner-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatSnackBarModule,
    MatProgressSpinnerModule,
  ],
  template: `
    <div class="p-4 max-w-5xl mx-auto space-y-5">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 class="text-2xl font-bold m-0">{{ isEdit ? 'Edit Banner' : 'Create Banner' }}</h1>
          <p class="text-sm text-gray-500 m-0">
            Configure images, dynamic category/product linking, platform visibility, and UTC scheduling.
          </p>
        </div>
        <button mat-stroked-button routerLink="/marketing/banners">
          <mat-icon class="mr-1">arrow_back</mat-icon> Back to Banners
        </button>
      </div>

      <form [formGroup]="form" (ngSubmit)="save()" class="space-y-5">
        <!-- Basic Details -->
        <mat-card class="p-5">
          <h2 class="text-base font-bold mb-4">1. Banner Information</h2>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <mat-form-field appearance="outline" class="md:col-span-2">
              <mat-label>Banner Title</mat-label>
              <input matInput formControlName="title" placeholder="e.g. Festival Mega Sale" maxlength="200" />
              <mat-error *ngIf="form.get('title')?.hasError('required')">Title is required</mat-error>
            </mat-form-field>

            <mat-form-field appearance="outline" class="md:col-span-2">
              <mat-label>Banner Description</mat-label>
              <textarea matInput formControlName="description" rows="2" placeholder="Optional subtitle or offer details"></textarea>
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>Banner Type</mat-label>
              <mat-select formControlName="banner_type">
                <mat-option *ngFor="let t of bannerTypes" [value]="t.value">{{ t.label }}</mat-option>
              </mat-select>
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>Campaign Name (Optional)</mat-label>
              <input matInput formControlName="campaign_name" placeholder="e.g. Diwali-2026" />
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>Display Platform</mat-label>
              <mat-select formControlName="display_platform">
                <mat-option value="both">Both Web &amp; Mobile</mat-option>
                <mat-option value="web">Web Only</mat-option>
                <mat-option value="mobile">Mobile Only</mat-option>
              </mat-select>
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>Display Order</mat-label>
              <input matInput type="number" formControlName="display_order" min="0" />
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>Internal Tracking Ref (Optional)</mat-label>
              <input matInput formControlName="internal_ref" placeholder="e.g. MKT-HERO-01" />
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>Status</mat-label>
              <mat-select formControlName="status">
                <mat-option value="active">Active</mat-option>
                <mat-option value="inactive">Inactive</mat-option>
                <mat-option value="scheduled">Scheduled</mat-option>
              </mat-select>
            </mat-form-field>
          </div>
        </mat-card>

        <!-- Images (Drag & Drop + Optimization) -->
        <mat-card class="p-5">
          <h2 class="text-base font-bold mb-1">2. Banner Images (Auto-Optimized WebP)</h2>
          <p class="text-xs text-gray-500 mb-4">Supported: JPEG, PNG, WebP, AVIF. Max 5MB per image. Stored securely by URL (never in DB).</p>
          <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div *ngFor="let slot of imageSlots" class="border-2 border-dashed border-gray-300 rounded-xl p-3 text-center hover:border-blue-500 transition"
              (dragover)="$event.preventDefault()"
              (drop)="onFileDrop($event, slot.key)"
            >
              <div class="text-xs font-bold uppercase text-gray-700 mb-2">{{ slot.label }}</div>

              <div *ngIf="getPreviewUrl(slot.control) as url; else emptySlot" class="space-y-2">
                <img [src]="url" [alt]="slot.label" class="w-full h-32 object-cover rounded-lg border" />
                <div class="flex justify-center gap-2">
                  <label class="cursor-pointer text-xs text-blue-600 font-semibold hover:underline">
                    Replace
                    <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" class="hidden" (change)="onFileSelected($event, slot.key)" />
                  </label>
                  <button type="button" class="text-xs text-red-600 font-semibold hover:underline" (click)="clearImage(slot.control)">
                    Remove
                  </button>
                </div>
              </div>

              <ng-template #emptySlot>
                <label class="cursor-pointer flex flex-col items-center justify-center h-32 bg-gray-50 rounded-lg">
                  <mat-spinner *ngIf="uploading[slot.key]" diameter="24"></mat-spinner>
                  <ng-container *ngIf="!uploading[slot.key]">
                    <mat-icon class="text-gray-400">cloud_upload</mat-icon>
                    <span class="text-xs text-gray-500 mt-1">Drop or click to upload</span>
                  </ng-container>
                  <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" class="hidden" (change)="onFileSelected($event, slot.key)" />
                </label>
              </ng-template>
            </div>
          </div>
        </mat-card>

        <!-- Dynamic Category & Redirect Linking -->
        <mat-card class="p-5">
          <h2 class="text-base font-bold mb-4">3. Dynamic Category &amp; Redirect Destination</h2>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <mat-form-field appearance="outline">
              <mat-label>Existing Category</mat-label>
              <mat-select formControlName="primary_category_id" (selectionChange)="onCategoryChange($event.value)">
                <mat-option [value]="null">— None —</mat-option>
                <mat-option *ngFor="let c of categories" [value]="c.id">{{ c.name }}</mat-option>
              </mat-select>
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>Subcategory (Dynamic)</mat-label>
              <mat-select formControlName="subcategory_id" [disabled]="subcategories.length === 0">
                <mat-option [value]="null">— None —</mat-option>
                <mat-option *ngFor="let s of subcategories" [value]="s.id">{{ s.name }}</mat-option>
              </mat-select>
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>Redirect Type</mat-label>
              <mat-select formControlName="redirect_type" (selectionChange)="onRedirectTypeChange($event.value)">
                <mat-option *ngFor="let r of redirectTypes" [value]="r.value">{{ r.label }}</mat-option>
              </mat-select>
            </mat-form-field>

            <!-- Dynamic destination field based on redirect_type -->
            <ng-container [ngSwitch]="form.get('redirect_type')?.value">
              <mat-form-field *ngSwitchCase="'category'" appearance="outline">
                <mat-label>Target Category</mat-label>
                <mat-select formControlName="redirect_target_id">
                  <mat-option *ngFor="let c of categories" [value]="c.id">{{ c.name }}</mat-option>
                </mat-select>
              </mat-form-field>

              <mat-form-field *ngSwitchCase="'subcategory'" appearance="outline">
                <mat-label>Target Subcategory</mat-label>
                <mat-select formControlName="redirect_target_id">
                  <mat-option *ngFor="let s of subcategories" [value]="s.id">{{ s.name }}</mat-option>
                </mat-select>
              </mat-form-field>

              <mat-form-field *ngSwitchCase="'product'" appearance="outline">
                <mat-label>Target Product</mat-label>
                <mat-select formControlName="redirect_target_id">
                  <mat-option *ngFor="let p of products" [value]="p.id">{{ p.name }}</mat-option>
                </mat-select>
              </mat-form-field>

              <mat-form-field *ngSwitchCase="'external_url'" appearance="outline">
                <mat-label>External URL (http/https only)</mat-label>
                <input matInput formControlName="redirect_url" placeholder="https://example.com/offer" />
              </mat-form-field>

              <mat-form-field *ngSwitchDefault appearance="outline">
                <mat-label>Internal App Path</mat-label>
                <input matInput formControlName="redirect_url" placeholder="/offers or /category" />
              </mat-form-field>
            </ng-container>
          </div>
        </mat-card>

        <!-- Scheduling -->
        <mat-card class="p-5">
          <h2 class="text-base font-bold mb-1">4. Campaign Scheduling (UTC)</h2>
          <p class="text-xs text-gray-500 mb-4">Leave blank for immediate publishing with no expiry.</p>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <mat-form-field appearance="outline">
              <mat-label>Start Date &amp; Time</mat-label>
              <input matInput type="datetime-local" formControlName="start_date" />
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>End Date &amp; Time</mat-label>
              <input matInput type="datetime-local" formControlName="end_date" />
            </mat-form-field>
          </div>
        </mat-card>

        <div class="flex justify-end gap-3">
          <button mat-stroked-button type="button" routerLink="/marketing/banners">Cancel</button>
          <button mat-flat-button color="primary" type="submit" [disabled]="form.invalid || saving">
            <mat-icon class="mr-1">save</mat-icon>
            {{ saving ? 'Saving...' : (isEdit ? 'Update Banner' : 'Create Banner') }}
          </button>
        </div>
      </form>
    </div>
  `,
})
export class BannerFormComponent implements OnInit {
  form: FormGroup;
  isEdit = false;
  bannerId: number | null = null;
  saving = false;

  categories: BannerCategoryOption[] = [];
  subcategories: BannerCategoryOption[] = [];
  products: BannerProductOption[] = [];

  uploading: Record<'desktop' | 'mobile' | 'tablet', boolean> = {
    desktop: false,
    mobile: false,
    tablet: false,
  };

  readonly imageSlots: Array<{ key: 'desktop' | 'mobile' | 'tablet'; label: string; control: string }> = [
    { key: 'desktop', label: 'Desktop Image (1920x800)', control: 'desktop_image_url' },
    { key: 'mobile', label: 'Mobile Image (900x600)', control: 'mobile_image_url' },
    { key: 'tablet', label: 'Tablet Image (Optional)', control: 'tablet_image_url' },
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

  constructor(
    private fb: FormBuilder,
    private route: ActivatedRoute,
    private router: Router,
    private bannerService: BannerService,
    private snackBar: MatSnackBar
  ) {
    this.form = this.fb.group({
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
      start_date: [''],
      end_date: [''],
      status: ['active' as BannerStatus, Validators.required],
      campaign_name: [''],
      internal_ref: [''],
    });
  }

  ngOnInit(): void {
    this.bannerService.getActiveCategories().subscribe((cats) => (this.categories = cats));
    this.bannerService.getProducts().subscribe((prods) => (this.products = prods));

    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam) {
      this.isEdit = true;
      this.bannerId = Number(idParam);
      this.loadExisting(this.bannerId);
    }
  }

  private toDatetimeLocal(iso: string | null): string {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  private loadExisting(id: number): void {
    this.bannerService.getById(id).subscribe({
      next: (res) => {
        const b = res.data;
        if (b.primary_category_id) {
          this.bannerService.getSubcategories(b.primary_category_id).subscribe((subs) => {
            this.subcategories = subs;
          });
        }
        this.form.patchValue({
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
          start_date: this.toDatetimeLocal(b.start_date),
          end_date: this.toDatetimeLocal(b.end_date),
          status: b.status === 'expired' ? 'inactive' : b.status,
          campaign_name: b.campaign_name || '',
          internal_ref: b.internal_ref || '',
        });
      },
      error: () => {
        this.snackBar.open('Failed to load banner.', 'Dismiss', { duration: 3000 });
        this.router.navigate(['/marketing/banners']);
      },
    });
  }

  onCategoryChange(catId: number | null): void {
    this.form.patchValue({ subcategory_id: null });
    this.subcategories = [];
    if (catId) {
      this.bannerService.getSubcategories(catId).subscribe((subs) => (this.subcategories = subs));
      if (this.form.get('redirect_type')?.value === 'category') {
        this.form.patchValue({ redirect_target_id: catId });
      }
    }
  }

  onRedirectTypeChange(rType: BannerRedirectType): void {
    if (rType === 'category') {
      this.form.patchValue({ redirect_target_id: this.form.get('primary_category_id')?.value, redirect_url: '' });
    } else if (rType === 'subcategory') {
      this.form.patchValue({ redirect_target_id: this.form.get('subcategory_id')?.value, redirect_url: '' });
    } else if (rType === 'product') {
      this.form.patchValue({ redirect_target_id: null, redirect_url: '' });
    } else {
      this.form.patchValue({ redirect_target_id: null });
    }
  }

  getPreviewUrl(controlName: string): string | null {
    return toFileUrl(this.form.get(controlName)?.value);
  }

  onFileSelected(event: Event, variant: 'desktop' | 'mobile' | 'tablet'): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) this.upload(file, variant);
  }

  onFileDrop(event: DragEvent, variant: 'desktop' | 'mobile' | 'tablet'): void {
    event.preventDefault();
    const file = event.dataTransfer?.files?.[0];
    if (file) this.upload(file, variant);
  }

  private upload(file: File, variant: 'desktop' | 'mobile' | 'tablet'): void {
    const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/avif'];
    if (!allowed.includes(file.type)) {
      this.snackBar.open('Unsupported image format. Use JPEG, PNG, WebP, or AVIF.', 'Dismiss', { duration: 4000 });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      this.snackBar.open('Image must be 5MB or smaller.', 'Dismiss', { duration: 4000 });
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
        this.form.patchValue({ [controlName]: res.data.url });
        this.snackBar.open(`${variant} image uploaded and optimized.`, 'OK', { duration: 2500 });
      },
      error: (err) => {
        this.uploading[variant] = false;
        this.snackBar.open(err?.error?.message || 'Upload failed.', 'Dismiss', { duration: 4000 });
      },
    });
  }

  clearImage(controlName: string): void {
    this.form.patchValue({ [controlName]: '' });
  }

  save(): void {
    if (this.form.invalid) return;
    const raw = this.form.value;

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
      start_date: raw.start_date ? new Date(raw.start_date).toISOString() : null,
      end_date: raw.end_date ? new Date(raw.end_date).toISOString() : null,
      status: raw.status,
      campaign_name: raw.campaign_name || null,
      internal_ref: raw.internal_ref || null,
    };

    this.saving = true;
    const request$ =
      this.isEdit && this.bannerId
        ? this.bannerService.update(this.bannerId, payload)
        : this.bannerService.create(payload);

    request$.subscribe({
      next: () => {
        this.saving = false;
        this.snackBar.open(
          this.isEdit ? 'Banner updated successfully.' : 'Banner created successfully.',
          'OK',
          { duration: 3000 }
        );
        this.router.navigate(['/marketing/banners']);
      },
      error: (err) => {
        this.saving = false;
        this.snackBar.open(err?.error?.message || 'Failed to save banner.', 'Dismiss', { duration: 4500 });
      },
    });
  }
}
