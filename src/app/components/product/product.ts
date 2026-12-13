import { ChangeDetectorRef, Component, ElementRef, ViewChild } from '@angular/core';
import { NgClass } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';

import { ReactiveFormsModule, FormsModule, FormGroup, FormArray, FormBuilder, Validators, AbstractControl, ValidationErrors } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { MatDialog } from '@angular/material/dialog';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { AlertService } from 'src/app/Securities/Services/alert.service';
import { AuthService } from 'src/app/Securities/Services/auth.service';
import { CommonService } from 'src/app/Securities/Services/common.service';
import { PermissionService } from 'src/app/Securities/Services/permissions.service';
import { MatTable } from 'src/utils/mat-table/mat-table';
import { extractFilePath, getProductPrimaryImage, parseImageList, toFileUrl, unwrapSingleRecord } from 'src/utils/file-url';
import { clearSafeImageCache, SafeImageDirective } from 'src/utils/safe-image.directive';
import { ViewDetailsDialog } from 'src/utils/view-details-dialog/view-details-dialog';
import { SocketService } from 'src/app/Securities/Services/socket.service';
import { Subscription } from 'rxjs';
import { GeminiAiService } from 'src/app/services/gemini-ai.service';
import { AppTranslatePipe } from 'src/app/pipes/app-translate.pipe';
import { formatDateDDMMYYYY, parseDateFromDDMMYYYY } from 'src/app/utils/date-utils';
import { BARCODE_PATTERN, noWhitespaceValidator } from 'src/utils/app-validators';
import { getErrorMessage } from 'src/app/utils/error-message.util';
import { FormFocusService } from 'src/app/services/form-focus.service';

import { MatTooltipModule } from '@angular/material/tooltip';

@Component({
  selector: 'app-product',
  standalone: true,
  imports: [
    NgClass,
    ReactiveFormsModule,
    FormsModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatCardModule,
    MatSelectModule,
    MatIconModule,
    MatTooltipModule,
    MatDatepickerModule,
    MatNativeDateModule,
    MatTable,
    SafeImageDirective,
    AppTranslatePipe
],
  templateUrl: './product.html',
  styleUrl: './product.scss',
})
export class Product {
  private readonly MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024;
  private readonly MAX_VIDEO_SIZE_BYTES = 50 * 1024 * 1024;
  private readonly MAX_GALLERY_IMAGES = 10;
  private readonly ALLOWED_IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp', '.tiff', '.tif', '.avif'];
  private readonly ALLOWED_VIDEO_EXTENSIONS = ['.mp4', '.mpeg', '.mpg', '.webm', '.mov', '.avi', '.mkv'];

  isSubmitting = false;
  isLoading = false;
  totalProductsCount = 0;

  tableColumns = [
    { columnDef: 'id', header: 'No' },
    { columnDef: 'name', header: 'Name', type: 'custom' },
    { columnDef: 'price', header: 'Price', type: 'currency' },
    { columnDef: 'stock_in_hand', header: 'Stock', type: 'custom' },
    { columnDef: 'product_type', header: 'Type' },
    { columnDef: 'sale_channel', header: 'Channel', type: 'badge' },
    { columnDef: 'manufacture_date', header: 'Mfg. Date', type: 'custom' },
    { columnDef: 'expiry_date', header: 'Expiry Date', type: 'custom' },
    { columnDef: 'approval_status', header: 'Approval State', type: 'custom' },
    { columnDef: 'status', header: 'Status', type: 'custom' },
  ];

  ProductForm: FormGroup;
  Product_Forms: boolean = false;
  Update_button: boolean = false;
  Products: any[] = [];
  Categories: any[] = [];
  ProductAttributes: any[] = [];

  // Stat Chip Computed Properties
  get publishedCount(): number { return (this.Products || []).filter((p: any) => p?.status === "Published" || p?.approval_status === "Published" || p?.approval_status === "Approved").length; }
  get pendingCount():   number { return (this.Products || []).filter((p: any) => p?.status === "Pending Approval" || p?.approval_status === "Pending Approval").length; }
  get draftCount():     number { return (this.Products || []).filter((p: any) => p?.status === "Draft" || p?.approval_status === "Draft").length; }
  AttributeValuesByAttr: { [attributeId: number]: any[] } = {};
  SelectedAttrValues: { [attributeId: number]: number[] } = {};
  SavedVariantDataMap: { [key: string]: any } = {};
  SingleAttrValuesByRow: { [index: number]: any[] } = {};
  SelectedProductId: any;
  SelectedVariantAttributeIds: number[] = [];
  showAdditionalAttributes: boolean = false;

  ImageFile: File | null = null;
  imagePreviewUrl: string | null = null;
  existingImageUrl: string | null = null;
  existingImageRawPath: string | null = null;
  imageRemoved: boolean = false;
  primaryImageLoadFailed: boolean = false;

  GalleryFiles: File[] = [];
  GalleryPreviews: string[] = [];
  ExistingGalleryImages: string[] = [];
  private failedTableThumbKeys = new Set<string>();
  private failedGalleryIndices = new Set<number>();

  VideoFile: File | null = null;
  videoPreviewUrl: string | null = null;
  existingVideoUrl: string | null = null;
  existingVideoRawPath: string | null = null;
  videoRemoved: boolean = false;

  selectedStatusFilter: string = 'all';
  selectedChannelFilter: string = 'all';
  selectedCategoryFilter: string = 'all';
  selectedProductTypeFilter: string = 'all';
  serverSearchQuery: string = '';
  aiLoading: boolean = false;
  variantSelectionError: string = '';
  private socketSub = new Subscription();
  private searchTimer: any = null;

  @ViewChild('productFormRef') productFormRef?: ElementRef<HTMLFormElement>;
  @ViewChild('mainImageInput') mainImageInput?: ElementRef<HTMLInputElement>;
  @ViewChild('galleryFileInput') galleryFileInput?: ElementRef<HTMLInputElement>;
  @ViewChild('videoFileInput') videoFileInput?: ElementRef<HTMLInputElement>;

  unitOptions = [
    { name: 'Piece', symbol: 'pc', category: 'COUNT' },
    { name: 'Kg', symbol: 'kg', category: 'WEIGHT' },
    { name: 'Gram', symbol: 'g', category: 'WEIGHT' },
    { name: 'Ton', symbol: 't', category: 'WEIGHT' },
    { name: 'Liter', symbol: 'l', category: 'VOLUME' },
    { name: 'ml', symbol: 'ml', category: 'VOLUME' },
    { name: 'Box', symbol: 'box', category: 'COUNT' },
    { name: 'Packet', symbol: 'pkt', category: 'COUNT' },
    { name: 'Carton', symbol: 'ctn', category: 'COUNT' },
    { name: 'Dozen', symbol: 'doz', category: 'COUNT' },
    { name: 'Bundle', symbol: 'bdl', category: 'COUNT' },
    { name: 'Roll', symbol: 'roll', category: 'COUNT' },
    { name: 'Meter', symbol: 'm', category: 'LENGTH' },
    { name: 'Feet', symbol: 'ft', category: 'LENGTH' }
  ];

  constructor(
    private fb: FormBuilder,
    private http: HttpClient,
    private authService: AuthService,
    private commonService: CommonService,
    private alert: AlertService,
    private cdr: ChangeDetectorRef,
    private dialog: MatDialog,
    public perm: PermissionService,
    private socketService: SocketService,
    private route: ActivatedRoute,
    private geminiAi: GeminiAiService,
    private formFocus: FormFocusService
  ) {
    this.ProductForm = fb.group({
      name: ['', [Validators.required, noWhitespaceValidator, Validators.maxLength(200)]],
      description: ['', Validators.maxLength(1000)],
      category: [''],
      base_unit: ['Piece', Validators.required],
      // Base selling price (required for all roles)
      price: ['', [Validators.required, Validators.min(0)]],
      // Purchase / cost price — visible only to Super_Admin and Admin
      purchase_cost: ['', Validators.min(0)],
      // Tiered pricing fields
      retail_price: ['', Validators.min(0)],
      wholesale_price: ['', Validators.min(0)],
      dealer_price: ['', Validators.min(0)],
      stock_in_hand: ['', [Validators.required, Validators.min(0)]],
      barcode: ['', [Validators.required, Validators.pattern(BARCODE_PATTERN)]],
      product_type: ['single', Validators.required],
      sale_channel: ['both', Validators.required],
      status: ['Draft', Validators.required],
      variants: this.fb.array([]),
      attributeValues: this.fb.array([]),
      unitConversions: this.fb.array([]),
      low_stock_threshold: [5, [Validators.required, Validators.min(0)]],
      critical_stock_threshold: [2, [Validators.required, Validators.min(0)]],
      manufacture_date: ['', Validators.required],
      expiry_date: ['', Validators.required]
    }, {
      validators: [this.expiryAfterManufactureValidator]
    });
  }

  private expiryAfterManufactureValidator = (group: AbstractControl): ValidationErrors | null => {
    const mfgCtrl = group.get('manufacture_date');
    const expCtrl = group.get('expiry_date');
    if (!mfgCtrl || !expCtrl) return null;

    const mfgDate = parseDateFromDDMMYYYY(mfgCtrl.value);
    const expDate = parseDateFromDDMMYYYY(expCtrl.value);

    if (mfgDate && expDate) {
      const mfgDay = new Date(mfgDate.getFullYear(), mfgDate.getMonth(), mfgDate.getDate());
      const expDay = new Date(expDate.getFullYear(), expDate.getMonth(), expDate.getDate());
      if (expDay < mfgDay) {
        const currentErrors = { ...(expCtrl.errors || {}), expiryBeforeMfg: true };
        expCtrl.setErrors(currentErrors);
        return { expiryBeforeMfg: true };
      }
    }

    if (expCtrl.hasError('expiryBeforeMfg')) {
      const remaining = { ...(expCtrl.errors || {}) };
      delete remaining['expiryBeforeMfg'];
      expCtrl.setErrors(Object.keys(remaining).length ? remaining : null);
    }
    return null;
  };

  ngOnInit() {
    this.getProducts();
    this.getCategories();
    this.getProductAttributes();
    this.loadUnitOptions();

    this.socketSub.add(
      this.socketService.on('product-created').subscribe(() => this.getProducts(undefined, true))
    );
    this.socketSub.add(
      this.socketService.on('product-updated').subscribe(() => this.getProducts(undefined, true))
    );
    this.socketSub.add(
      this.socketService.on('product-update').subscribe(() => this.getProducts(undefined, true))
    );
    this.socketSub.add(
      this.socketService.on('product-deleted').subscribe(() => this.getProducts(undefined, true))
    );
    this.socketSub.add(
      this.socketService.on('product-approval-update').subscribe(() => this.getProducts(undefined, true))
    );
    this.socketSub.add(
      this.socketService.on('approval-update').subscribe(() => this.getProducts(undefined, true))
    );
    this.socketSub.add(
      this.socketService.on('stock-update').subscribe(() => this.getProducts(undefined, true))
    );
    this.socketSub.add(
      this.socketService.on('category-update').subscribe(() => {
        this.commonService.invalidateCacheForEndpoint('categories');
        this.getCategories();
      })
    );
    this.socketSub.add(
      this.socketService.on('attribute-update').subscribe(() => {
        this.commonService.invalidateCacheForEndpoint('product-attributes');
        this.AttributeValuesByAttr = {};
        this.getProductAttributes();
      })
    );

    // Sidebar submenu items (Product List / Published Products / Pending
    // Approval / Add Product) all route here and distinguish themselves via
    // query params since they share one page.
    this.socketSub.add(
      this.route.queryParamMap.subscribe((params) => {
        const filter = params.get('filter');
        if (filter && filter !== this.selectedStatusFilter) {
          this.filterByStatus(filter);
        }
        const wantsAdd = params.get('action') === 'add';
        if (wantsAdd && !this.Product_Forms) {
          this.AddNewUser();
        } else if (!wantsAdd && this.Product_Forms) {
          this.cancelProduct();
        }
        this.cdr.detectChanges();
      })
    );
  }

  ngOnDestroy() {
    this.socketSub.unsubscribe();
    if (this.searchTimer) {
      clearTimeout(this.searchTimer);
    }
    if (this.videoPreviewUrl && this.videoPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(this.videoPreviewUrl);
    }
  }

  get variants(): FormArray {
    return this.ProductForm.get('variants') as FormArray;
  }

  get attributeValues(): FormArray {
    return this.ProductForm.get('attributeValues') as FormArray;
  }

  get unitConversions(): FormArray {
    return this.ProductForm.get('unitConversions') as FormArray;
  }

  addUnitConversionRow() {
    this.unitConversions.push(this.fb.group({
      id: [null],
      unit_name: ['', Validators.required],
      unit_symbol: [''],
      category: ['COUNT'],
      conversion_to_base: [1.0, [Validators.required, Validators.min(0.000001)]],
      is_sale_unit: [true],
      is_purchase_unit: [true]
    }));
    this.cdr.detectChanges();
  }

  removeUnitConversionRow(index: number) {
    this.unitConversions.removeAt(index);
    this.cdr.detectChanges();
  }

  onUnitConversionSelect(index: number, selectedUnitName: string) {
    const row = this.unitConversions.at(index);
    if (!row) return;
    const match = this.unitOptions.find(
      u => u.name.toLowerCase() === (selectedUnitName || '').toLowerCase()
    );
    if (match) {
      row.patchValue({
        unit_name: match.name,
        unit_symbol: match.symbol,
        category: match.category || 'COUNT'
      });
    }
  }

  loadUnitOptions() {
    this.commonService.getApi('unit-options').subscribe({
      next: (res: any) => {
        const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
        if (list.length > 0) {
          this.unitOptions = list
            .filter((u: any) => u.status === true || u.status === 'Active' || u.status === undefined)
            .map((u: any) => ({
              name: u.name,
              symbol: u.symbol,
              category: u.category || 'COUNT'
            }));
        }
        this.cdr.detectChanges();
      },
      error: () => {
        // Keeps initial fallback unitOptions list
      }
    });
  }


  // ── Barcode Scanner & Lookup ──────────────────────────────────────────────────
  showScannerModal: boolean = false;
  mediaStream: MediaStream | null = null;
  scannedCode: string = '';
  scannerStatus: string = 'Initializing scanner...';
  activeBarcodeTarget: 'main' | number | 'lookup' = 'main';
  scannerMode: 'form' | 'lookup' = 'form';

  @ViewChild('scannerVideo') scannerVideo!: ElementRef<HTMLVideoElement>;
  @ViewChild('hardwareScanInput') hardwareScanInput!: ElementRef<HTMLInputElement>;

  generateRandomBarcode(variantIndex?: number): void {
    const prefix = '890';
    const randomDigits = Math.floor(100000000 + Math.random() * 900000000).toString();
    const generated = `${prefix}${randomDigits}`;

    if (variantIndex !== undefined && variantIndex >= 0) {
      const vArray = this.ProductForm.get('variants') as FormArray;
      if (vArray && vArray.at(variantIndex)) {
        vArray.at(variantIndex).patchValue({ Barcode: generated });
        this.alert.success(`Generated variant barcode ${generated}`);
      }
    } else {
      this.ProductForm.patchValue({ barcode: generated });
      this.alert.success(`Generated barcode ${generated}`);
    }
    this.cdr.detectChanges();
  }

  openBarcodeScannerModal(target: 'main' | number | 'lookup' = 'main'): void {
    this.activeBarcodeTarget = target;
    this.scannerMode = target === 'lookup' ? 'lookup' : 'form';
    this.showScannerModal = true;
    this.scannedCode = '';
    this.scannerStatus = target === 'lookup'
      ? 'Scan or enter a product/variant barcode to verify and open details'
      : 'Camera & Hardware Scanner Ready';
    this.cdr.detectChanges();

    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
        .then((stream) => {
          this.mediaStream = stream;
          if (this.scannerVideo && this.scannerVideo.nativeElement) {
            this.scannerVideo.nativeElement.srcObject = stream;
          }
          this.scannerStatus = 'Camera active. Scan any barcode tag or use a USB/Bluetooth scanner.';
          this.cdr.detectChanges();
        })
        .catch((err) => {
          console.warn('Camera access error:', err);
          this.scannerStatus = 'Hardware Scanner Mode Active (Camera unavailable or permission denied).';
          this.cdr.detectChanges();
        });
    }

    setTimeout(() => {
      if (this.hardwareScanInput && this.hardwareScanInput.nativeElement) {
        this.hardwareScanInput.nativeElement.focus();
      }
    }, 300);
  }

  openBarcodeLookupModal(): void {
    this.openBarcodeScannerModal('lookup');
  }

  closeBarcodeScannerModal(): void {
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach(track => track.stop());
      this.mediaStream = null;
    }
    this.showScannerModal = false;
    this.scannedCode = '';
    this.cdr.detectChanges();
  }

  applyScannedBarcode(code?: string): void {
    const codeToApply = (code || this.scannedCode || '').trim();
    if (!codeToApply) {
      this.alert.error('Please scan or enter a barcode number before applying.');
      return;
    }

    if (this.scannerMode === 'lookup') {
      this.closeBarcodeScannerModal();
      this.lookupProductByBarcode(codeToApply);
      return;
    }

    if (!BARCODE_PATTERN.test(codeToApply)) {
      this.alert.error(`Invalid barcode "${codeToApply}". Barcode must be 8 to 14 numeric digits.`);
      return;
    }

    if (this.activeBarcodeTarget === 'main') {
      const barcodeCtrl = this.ProductForm.get('barcode');
      barcodeCtrl?.setValue(codeToApply);
      barcodeCtrl?.markAsTouched();
      barcodeCtrl?.markAsDirty();
      barcodeCtrl?.updateValueAndValidity();
    } else if (typeof this.activeBarcodeTarget === 'number') {
      const vArray = this.ProductForm.get('variants') as FormArray;
      const targetRow = vArray?.at(this.activeBarcodeTarget);
      if (targetRow) {
        const vBarcodeCtrl = targetRow.get('Barcode');
        vBarcodeCtrl?.setValue(codeToApply);
        vBarcodeCtrl?.markAsTouched();
        vBarcodeCtrl?.markAsDirty();
        vBarcodeCtrl?.updateValueAndValidity();
      }
    }

    this.alert.success(`Applied barcode ${codeToApply}`);
    this.closeBarcodeScannerModal();
  }

  lookupProductByBarcode(barcode: string): void {
    const trimmed = (barcode || '').trim();
    if (!trimmed) {
      this.alert.error('Please enter a barcode to scan.');
      return;
    }
    this.isLoading = true;
    this.commonService.invalidateCacheForEndpoint('products/scan');
    this.commonService.getApi('products/scan', { barcode: trimmed }).subscribe({
      next: (res: any) => {
        this.isLoading = false;
        const found = res?.data;
        if (found?.id) {
          this.viewItem(found, res?.message || `Barcode Verified: ${found.name}`);
        } else {
          this.alert.warning(res?.message || `No product found with barcode "${trimmed}".`);
        }
        this.cdr.detectChanges();
      },
      error: (err: any) => {
        this.isLoading = false;
        this.alert.error(getErrorMessage(err, `No product found with barcode "${trimmed}".`));
        this.cdr.detectChanges();
      }
    });
  }

  onHardwareScanSubmit(event: Event): void {
    event.preventDefault();
    if (this.scannedCode.trim()) {
      this.applyScannedBarcode(this.scannedCode.trim());
    }
  }

  toFileUrl(path: string | null | undefined): string | null {
    return toFileUrl(path);
  }

  getProductThumbUrl(row: any): string | null {
    return toFileUrl(getProductPrimaryImage(row));
  }

  private getTableThumbKey(row: any): string {
    return `${row?.id ?? row?.barcode ?? row?.name ?? ''}|${getProductPrimaryImage(row) ?? ''}`;
  }

  onTableThumbState(row: any, failed: boolean): void {
    const key = this.getTableThumbKey(row);
    if (failed) {
      this.failedTableThumbKeys.add(key);
    } else {
      this.failedTableThumbKeys.delete(key);
    }
    this.cdr.markForCheck();
  }

  isTableThumbFailed(row: any): boolean {
    return this.failedTableThumbKeys.has(this.getTableThumbKey(row));
  }

  onPrimaryImageState(failed: boolean): void {
    this.primaryImageLoadFailed = failed;
    this.cdr.markForCheck();
  }

  onExistingGalleryImageState(index: number, failed: boolean): void {
    if (failed) {
      this.failedGalleryIndices.add(index);
    } else {
      this.failedGalleryIndices.delete(index);
    }
    this.cdr.markForCheck();
  }

  isExistingGalleryImageFailed(index: number): boolean {
    return this.failedGalleryIndices.has(index);
  }

  getRegistrationId() {
    const user = this.authService.getUser();
    return user?.id ?? user?.userId ?? '';
  }

  // ── Expiry Date Utilities ─────────────────────────────────────────────────

  /** Returns days until expiry (negative if already expired).
   *  Accepts Date objects (from Material datepicker) and DD-MM-YYYY / ISO strings (from API).
   *  Ignores uninitialized/sentinel epoch dates (year <= 1970, e.g. 1899-11-30 or 1900-01-01). */
  daysUntilExpiry(expiryDate: Date | string | null | undefined): number | null {
    if (!expiryDate) return null;
    const expiry = parseDateFromDDMMYYYY(expiryDate);
    if (!expiry || isNaN(expiry.getTime()) || expiry.getFullYear() <= 1970) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    expiry.setHours(0, 0, 0, 0);
    return Math.floor((expiry.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  }

  /** Convert a Date object or ISO string to DD-MM-YYYY format for API */
  toISODateString(date: Date | string | null | undefined): string {
    return formatDateDDMMYYYY(date);
  }

  /** Returns 'expired', 'warning' (≤2 days), or 'ok' */
  getExpiryStatus(product: any): 'expired' | 'warning' | 'ok' | 'none' {
    const days = this.daysUntilExpiry(product?.expiry_date);
    if (days === null) return 'none';
    if (days < 0) return 'expired';
    if (days <= 2) return 'warning';
    return 'ok';
  }

  private escapeHtml(text: string): string {
    return String(text || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /** Check all products and fire Swal popup + browser push notification for expired/near-expired */
  checkAndShowExpiryNotifications(products: any[]) {
    if (!products?.length || this.Product_Forms) return;

    const expired: any[] = [];
    const nearExpiry: any[] = [];

    products.forEach(p => {
      if (p?.is_deleted || String(p?.status || '').toLowerCase() === 'inactive') return;
      const days = this.daysUntilExpiry(p?.expiry_date);
      if (days === null) return;
      if (days < 0) expired.push({ ...p, days });
      else if (days <= 2) nearExpiry.push({ ...p, days });
    });

    // Request browser notification permission on first use
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }

    const sendPush = (title: string, body: string) => {
      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
        new Notification(title, { body });
      }
    };

    if (expired.length > 0) {
      const htmlList = expired
        .map(p => {
          const expStr = formatDateDDMMYYYY(p?.expiry_date);
          const dateNote = expStr ? ` (Expired on ${this.escapeHtml(expStr)})` : '';
          return `❌ <b>${this.escapeHtml(p?.name || 'Unnamed Product')}</b> — expired ${Math.abs(p.days)} day(s) ago${dateNote}`;
        })
        .join('<br>');
      this.alert.fire({
        icon: 'error',
        title: `🚨 ${expired.length} Expired Product${expired.length > 1 ? 's' : ''} Detected!`,
        html: `<div style="text-align:left;font-size:14px;"><b>Please review and remove expired items from sale:</b><br><br>${htmlList}</div>`,
        confirmButtonText: 'Review Products',
        confirmButtonColor: '#ef4444'
      });
      expired.forEach(p => sendPush('🚨 Expired Product Alert', `${p.name} expired ${Math.abs(p.days)} day(s) ago. Remove from sale immediately.`));
    }

    if (nearExpiry.length > 0) {
      const delayMs = expired.length > 0 ? 600 : 0;
      setTimeout(() => {
        const htmlList = nearExpiry
          .map(p => `⚠️ <b>${this.escapeHtml(p?.name || 'Unnamed Product')}</b> — expires ${p.days === 0 ? 'TODAY' : 'in ' + p.days + ' day(s)'}`)
          .join('<br>');
        this.alert.fire({
          icon: 'warning',
          title: `⚠️ ${nearExpiry.length} Product${nearExpiry.length > 1 ? 's' : ''} Expiring Soon!`,
          html: `<div style="text-align:left;font-size:14px;"><b>These products expire within 2 days:</b><br><br>${htmlList}</div>`,
          confirmButtonText: "OK, I'll handle it",
          confirmButtonColor: '#f59e0b'
        });
        nearExpiry.forEach(p => sendPush('⚠️ Expiry Warning', `${p.name} expires ${p.days === 0 ? 'TODAY' : 'in ' + p.days + ' day(s)'}. Take action now.`));
      }, delayMs);
    }
  }

  // ── Table Cell & Role Display Helpers ──────────────────────────────────────

  isTrashMode(product?: any): boolean {
    return Boolean(product?.is_deleted || this.selectedStatusFilter === 'deleted');
  }

  canToggleStatus(): boolean {
    return (
      this.perm.canApproveProducts() ||
      this.perm.canActivateRecord('/product') ||
      this.perm.canDeactivateRecord('/product') ||
      (this.perm.hasRoleAction('canUpdate') && !this.perm.isEmployeeSelfService())
    );
  }

  canRestoreProduct(): boolean {
    return (
      this.perm.canRestoreRecord('/product') ||
      this.perm.canApproveProducts() ||
      this.perm.hasRoleAction('canDelete')
    );
  }

  formatDisplayDate(date: any): string {
    if (!date) return '—';
    const parsed = parseDateFromDDMMYYYY(date);
    if (!parsed || isNaN(parsed.getTime()) || parsed.getFullYear() <= 1970) return '—';
    const dd = String(parsed.getDate()).padStart(2, '0');
    const mm = String(parsed.getMonth() + 1).padStart(2, '0');
    const yyyy = parsed.getFullYear();
    return `${dd}-${mm}-${yyyy}`;
  }

  getStockState(product: any): 'critical' | 'low' | 'ok' {
    const stock = Number(product?.stock_in_hand ?? product?.stock ?? 0);
    const crit = Number(product?.critical_stock_threshold ?? 2);
    const low = Number(product?.low_stock_threshold ?? 5);
    if (stock <= crit) return 'critical';
    if (stock <= low) return 'low';
    return 'ok';
  }

  getApprovalBadgeClass(value: any): string {
    const val = String(value || '').toLowerCase().trim();
    if (val === 'published' || val === 'approved') return 'bg-success';
    if (val === 'pending approval' || val === 'pending' || val === 'draft') return 'bg-warn';
    if (val === 'rejected') return 'bg-error';
    return 'bg-info';
  }

  getStatusBadgeClass(value: any): string {
    const val = String(value || '').toLowerCase().trim();
    if (val === 'active' || val === 'published' || val === 'approved') return 'bg-success';
    if (val === 'draft' || val === 'pending approval' || val === 'pending') return 'bg-warn';
    if (val === 'inactive' || val === 'rejected' || val === 'deleted') return 'bg-error';
    return 'bg-info';
  }

  getProducts(onLoaded?: () => void, forceRefresh: boolean = false) {
    if (forceRefresh) {
      this.commonService.invalidateCacheForEndpoint('products');
    }

    const params: any = { limit: 1000 };
    if (this.selectedStatusFilter === 'deleted') {
      params.is_deleted = 'true';
    } else {
      params.is_deleted = 'false';
      if (this.selectedStatusFilter !== 'all') {
        params.status = this.selectedStatusFilter;
      }
    }
    if (this.selectedChannelFilter && this.selectedChannelFilter !== 'all') {
      params.sale_channel = this.selectedChannelFilter;
    }
    if (this.selectedCategoryFilter && this.selectedCategoryFilter !== 'all') {
      params.category = this.selectedCategoryFilter;
    }
    if (this.selectedProductTypeFilter && this.selectedProductTypeFilter !== 'all') {
      params.product_type = this.selectedProductTypeFilter;
    }
    const trimmedSearch = (this.serverSearchQuery || '').trim();
    if (trimmedSearch) {
      params.search = trimmedSearch;
    }

    this.isLoading = true;
    this.commonService.getApi(`products`, params).subscribe({
      next: (res: any) => {
        const rawList = res?.data?.data ?? res?.data ?? res;
        this.Products = Array.isArray(rawList) ? rawList : [];
        this.failedTableThumbKeys.clear();
        this.totalProductsCount = Number(res?.pagination?.totalRecords ?? res?.total ?? this.Products.length);
        this.isLoading = false;
        onLoaded?.();
        if (!this.isTrashMode()) {
          this.checkAndShowExpiryNotifications(this.Products);
        }
        this.cdr.detectChanges();
      },
      error: (err: any) => {
        this.isLoading = false;
        this.Products = [];
        this.totalProductsCount = 0;
        this.alert.error(getErrorMessage(err, 'Could not load products. Please try again.'));
        this.cdr.detectChanges();
      }
    });
  }

  filterByStatus(status: string) {
    this.selectedStatusFilter = status;
    this.getProducts(undefined, true);
  }

  filterByChannel(channel: string) {
    this.selectedChannelFilter = channel;
    this.getProducts(undefined, true);
  }

  filterByCategory(category: string) {
    this.selectedCategoryFilter = category || 'all';
    this.getProducts(undefined, true);
  }

  filterByProductType(productType: string) {
    this.selectedProductTypeFilter = productType || 'all';
    this.getProducts(undefined, true);
  }

  onServerSearchChange(value: string) {
    this.serverSearchQuery = value;
    if (this.searchTimer) {
      clearTimeout(this.searchTimer);
    }
    this.searchTimer = setTimeout(() => {
      this.getProducts(undefined, true);
    }, 350);
  }

  resetAllFilters() {
    this.selectedStatusFilter = 'all';
    this.selectedChannelFilter = 'all';
    this.selectedCategoryFilter = 'all';
    this.selectedProductTypeFilter = 'all';
    this.serverSearchQuery = '';
    this.getProducts(undefined, true);
  }

  getCategories() {
    this.commonService.getApi(`categories`).subscribe({
      next: (res: any) => {
        const rawList = res?.data?.data ?? res?.data ?? res;
        this.Categories = Array.isArray(rawList) ? rawList : [];
        this.cdr.detectChanges();
      },
      error: (err: any) => {
        console.error('Failed to load categories:', err);
        this.Categories = [];
        this.cdr.detectChanges();
      }
    });
  }

  getProductAttributes() {
    this.commonService.getApi(`product-attributes`, { limit: 500 }).subscribe({
      next: (res: any) => {
        const rawList = res?.data?.data ?? res?.data ?? res;
        this.ProductAttributes = Array.isArray(rawList) ? rawList : [];
        this.cdr.detectChanges();
      },
      error: (err: any) => {
        console.error('Failed to load product attributes:', err);
        this.ProductAttributes = [];
        this.cdr.detectChanges();
      }
    });
  }

  loadAllAttributeValues() {
    if (!this.ProductAttributes?.length) return;
    this.ProductAttributes.forEach((attr: any) => {
      if (this.AttributeValuesByAttr[attr.Id]) return;
      this.commonService.getApi(`product-attribute-values`, { ProductAttributeId: attr.Id, limit: 500 }).subscribe({
        next: (res: any) => {
          const list = res?.data?.data ?? res?.data ?? [];
          this.AttributeValuesByAttr[attr.Id] = Array.isArray(list) ? list : [];
          this.cdr.detectChanges();
        }
      });
    });
  }

  generateAIDescription() {
    const name = this.ProductForm.get('name')?.value || '';
    const category = this.ProductForm.get('category')?.value || 'General';
    const price = this.ProductForm.get('price')?.value;

    if (!name || name.trim() === '') {
      this.alert.error('Please enter a Product Name first to generate an AI description.');
      return;
    }

    this.aiLoading = true;
    this.cdr.detectChanges();

    this.geminiAi.generateProductDescription(name, category, price).subscribe({
      next: (desc) => {
        this.ProductForm.patchValue({ description: desc });
        this.aiLoading = false;
        this.alert.success('AI Product Description generated successfully!');
        this.cdr.detectChanges();
      },
      error: () => {
        this.aiLoading = false;
        this.alert.error('Failed to generate AI description. Using default template.');
        this.cdr.detectChanges();
      }
    });
  }

  getSelectedValuesForAttr(attributeId: number): number[] {
    return this.SelectedAttrValues[attributeId] || [];
  }

  onAttrValueChange(attributeId: number, selectedIds: number[]) {
    this.SelectedAttrValues[attributeId] = selectedIds;
    if (this.ProductForm.get('product_type')?.value === 'variant') {
      this.regenerateVariantsFromSelection();
    }
  }

  onSingleAttrRowChange(attrId: number, rowIndex: number, initialValueId?: number | null) {
    const row = this.attributeValues.at(rowIndex);
    row?.get('ProductAttributeValueId')?.setValue(null);
    this.SingleAttrValuesByRow[rowIndex] = [];
    if (!attrId) return;
    this.commonService.getApi(`product-attribute-values`, { ProductAttributeId: attrId, limit: 500 }).subscribe({
      next: (res: any) => {
        const list = res?.data?.data ?? res?.data ?? [];
        this.SingleAttrValuesByRow[rowIndex] = Array.isArray(list) ? list : [];
        if (initialValueId !== undefined && initialValueId !== null) {
          row?.get('ProductAttributeValueId')?.setValue(initialValueId);
        }
        this.cdr.detectChanges();
      }
    });
  }

  toggleAdditionalAttributes() {
    this.showAdditionalAttributes = !this.showAdditionalAttributes;
    if (this.showAdditionalAttributes && this.attributeValues.length === 0) {
      this.addAttrValueRow();
    }
  }

  addAttrValueRow() {
    const index = this.attributeValues.length;
    this.attributeValues.push(this.fb.group({
      ProductAttributeId: [null],
      ProductAttributeValueId: [null]
    }));
    this.SingleAttrValuesByRow[index] = [];
    this.cdr.detectChanges();
  }

  removeAttrValueRow(index: number) {
    this.alert.confirm("Are you sure you want to remove this attribute?").then((result) => {
      if (result.isConfirmed) {
        this.attributeValues.removeAt(index);
        delete this.SingleAttrValuesByRow[index];
        // Re-index remaining rows
        const newMap: { [index: number]: any[] } = {};
        Object.entries(this.SingleAttrValuesByRow).forEach(([k, v]) => {
          const i = Number(k);
          newMap[i > index ? i - 1 : i] = v;
        });
        this.SingleAttrValuesByRow = newMap;
        this.cdr.detectChanges();
      }
    });
  }

  /** Returns attributes not already selected in other rows (current row's own value is always included). */
  getAvailableAttributes(rowIndex: number): any[] {
    if (!this.ProductAttributes) return [];
    const usedIds = new Set<number>();
    this.attributeValues.controls.forEach((ctrl, i) => {
      if (i !== rowIndex) {
        const val = ctrl.get('ProductAttributeId')?.value;
        if (val) usedIds.add(val);
      }
    });
    return this.ProductAttributes.filter((attr: any) => !usedIds.has(attr.Id));
  }

  get allAttributesUsed(): boolean {
    const total = this.ProductAttributes?.length || 0;
    const used = this.attributeValues.controls.filter(
      ctrl => ctrl.get('ProductAttributeId')?.value
    ).length;
    return used >= total;
  }

  regenerateVariantsFromSelection() {
    // Preserve edits from currently displayed variant rows before rebuilding
    this.variants.controls.forEach((ctrl) => {
      const val = ctrl.value;
      if (val?.ProductAttributeId && val?.ProductAttributeValueId) {
        const key = `${val.ProductAttributeId}_${val.ProductAttributeValueId}`;
        this.SavedVariantDataMap[key] = {
          Id: val.Id || null,
          Price: val.Price,
          Stock: val.Stock,
          Barcode: val.Barcode
        };
      }
    });

    this.variants.clear();
    Object.entries(this.SelectedAttrValues).forEach(([attrId, valueIds]) => {
      (valueIds as number[]).forEach((valueId: number) => {
        const key = `${attrId}_${valueId}`;
        const saved = this.SavedVariantDataMap[key];
        this.variants.push(this.fb.group({
          Id: [saved?.Id || null],
          ProductAttributeId: [Number(attrId), Validators.required],
          ProductAttributeValueId: [valueId, Validators.required],
          Barcode: [saved?.Barcode || '', Validators.pattern(BARCODE_PATTERN)],
          Price: [saved?.Price ?? '', [Validators.required, Validators.min(0)]],
          Stock: [saved?.Stock ?? '', [Validators.required, Validators.min(0)]]
        }));
      });
    });

    if (this.variants.length > 0) {
      this.variantSelectionError = '';
    }
  }

  getAttrName(attrId: number): string {
    return this.ProductAttributes?.find((a: any) => a.Id === attrId)?.Name || '';
  }

  getAttrValueName(attrId: number, valueId: number): string {
    return this.AttributeValuesByAttr[attrId]?.find((v: any) => v.Id === valueId)?.Name || '';
  }

  getVariantCombinationLabel(variant: any): string {
    const attrId = variant.get('ProductAttributeId')?.value;
    const valueId = variant.get('ProductAttributeValueId')?.value;
    const attrName = this.getAttrName(attrId);
    const valueName = this.getAttrValueName(attrId, valueId);
    return attrName && valueName ? `${attrName}: ${valueName}` : (attrName || valueName || '');
  }

  onVariantAttributeChange(selectedAttrIds: number[]) {
    this.SelectedVariantAttributeIds = selectedAttrIds;
    selectedAttrIds.forEach(attrId => {
      if (!this.AttributeValuesByAttr[attrId]) {
        this.commonService.getApi(`product-attribute-values`, { ProductAttributeId: attrId, limit: 500 }).subscribe({
          next: (res: any) => {
            const list = res?.data?.data ?? res?.data ?? [];
            this.AttributeValuesByAttr[attrId] = Array.isArray(list) ? list : [];
            this.cdr.detectChanges();
          }
        });
      }
    });
    Object.keys(this.SelectedAttrValues).forEach(key => {
      if (!selectedAttrIds.includes(Number(key))) {
        delete this.SelectedAttrValues[Number(key)];
      }
    });
    this.regenerateVariantsFromSelection();
  }

  getVariantValueSelectionKeys(): string[] {
    const keys: string[] = [];
    Object.entries(this.SelectedAttrValues).forEach(([attrId, valueIds]) => {
      (valueIds as number[]).forEach(valueId => keys.push(`${attrId}:${valueId}`));
    });
    return keys;
  }

  onVariantValueChange(selectedKeys: string[]) {
    this.SelectedAttrValues = {};
    selectedKeys.forEach(key => {
      const [attrIdStr, valueIdStr] = key.split(':');
      const attrId = Number(attrIdStr);
      const valueId = Number(valueIdStr);
      if (!this.SelectedAttrValues[attrId]) this.SelectedAttrValues[attrId] = [];
      this.SelectedAttrValues[attrId].push(valueId);
    });
    this.regenerateVariantsFromSelection();
  }

  onProductTypeChange(value: string) {
    this.variantSelectionError = '';
    if (value === 'variant') {
      this.variants.clear();
      this.SelectedAttrValues = {};
      this.SavedVariantDataMap = {};
      this.SelectedVariantAttributeIds = [];
      this.attributeValues.clear();
      this.SingleAttrValuesByRow = {};
      this.addAttrValueRow();
    } else {
      this.variants.clear();
      this.SelectedAttrValues = {};
      this.SelectedVariantAttributeIds = [];
      this.attributeValues.clear();
      this.SingleAttrValuesByRow = {};
      this.addAttrValueRow();
    }
  }


  private hasAllowedExtension(filename: string, allowedExts: string[]): boolean {
    const lower = (filename || '').toLowerCase();
    return allowedExts.some(ext => lower.endsWith(ext));
  }

  private totalNewUploadFilesCount(additionalNewFiles: number = 0): number {
    return (this.ImageFile ? 1 : 0) + this.GalleryFiles.length + (this.VideoFile ? 1 : 0) + additionalNewFiles;
  }

  detectImage(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    if (!this.hasAllowedExtension(file.name, this.ALLOWED_IMAGE_EXTENSIONS)) {
      this.alert.error('Unsupported image format. Please choose a JPG, PNG, WEBP, GIF, BMP, TIFF, or AVIF image.');
      input.value = '';
      return;
    }
    if (file.size > this.MAX_IMAGE_SIZE_BYTES) {
      this.alert.error(`Primary image "${file.name}" exceeds the 10MB upload limit.`);
      input.value = '';
      return;
    }
    if (!this.ImageFile && this.totalNewUploadFilesCount(1) > this.MAX_GALLERY_IMAGES) {
      this.alert.error('You can upload at most 10 files (primary image, gallery images, and video) in a single save.');
      input.value = '';
      return;
    }

    this.ImageFile = file;
    this.imageRemoved = false;
    this.primaryImageLoadFailed = false;
    const reader = new FileReader();
    reader.onload = () => {
      this.imagePreviewUrl = reader.result as string;
      this.cdr.detectChanges();
    };
    reader.readAsDataURL(file);
    input.value = '';
  }

  removeImage() {
    this.alert.confirm("Are you sure you want to remove the main image?").then((result) => {
      if (result.isConfirmed) {
        this.ImageFile = null;
        this.imagePreviewUrl = null;
        this.existingImageUrl = null;
        this.existingImageRawPath = null;
        this.primaryImageLoadFailed = false;
        this.imageRemoved = this.Update_button;
        if (this.mainImageInput?.nativeElement) {
          this.mainImageInput.nativeElement.value = '';
        }
        this.cdr.detectChanges();
      }
    });
  }

  detectGalleryFiles(event: Event) {
    const input = event.target as HTMLInputElement;
    const files = input.files ? Array.from(input.files) : [];
    if (!files.length) return;

    for (const file of files) {
      if (!this.hasAllowedExtension(file.name, this.ALLOWED_IMAGE_EXTENSIONS)) {
        this.alert.error(`"${file.name}" is not a supported image format (JPG, PNG, WEBP, GIF, BMP, TIFF, AVIF).`);
        continue;
      }
      if (file.size > this.MAX_IMAGE_SIZE_BYTES) {
        this.alert.error(`"${file.name}" exceeds the 10MB image limit.`);
        continue;
      }
      if (this.ExistingGalleryImages.length + this.GalleryFiles.length >= this.MAX_GALLERY_IMAGES) {
        this.alert.warning(`Maximum of ${this.MAX_GALLERY_IMAGES} gallery images allowed per product.`);
        break;
      }
      if (this.totalNewUploadFilesCount(1) > this.MAX_GALLERY_IMAGES) {
        this.alert.warning('Maximum of 10 uploaded files allowed per save.');
        break;
      }

      this.GalleryFiles.push(file);
      const previewIndex = this.GalleryPreviews.length;
      this.GalleryPreviews.push('');
      const reader = new FileReader();
      reader.onload = () => {
        this.GalleryPreviews[previewIndex] = reader.result as string;
        this.cdr.detectChanges();
      };
      reader.readAsDataURL(file);
    }
    input.value = '';
  }

  removeNewGalleryImage(index: number) {
    this.alert.confirm("Are you sure you want to remove this new gallery image?").then((result) => {
      if (result.isConfirmed) {
        this.GalleryFiles.splice(index, 1);
        this.GalleryPreviews.splice(index, 1);
        this.cdr.detectChanges();
      }
    });
  }

  removeExistingGalleryImage(index: number) {
    this.alert.confirm("Are you sure you want to remove this gallery image?").then((result) => {
      if (result.isConfirmed) {
        this.ExistingGalleryImages.splice(index, 1);
        const updatedFailed = new Set<number>();
        this.failedGalleryIndices.forEach((failedIdx) => {
          if (failedIdx < index) updatedFailed.add(failedIdx);
          else if (failedIdx > index) updatedFailed.add(failedIdx - 1);
        });
        this.failedGalleryIndices = updatedFailed;
        this.cdr.detectChanges();
      }
    });
  }

  detectVideo(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    if (!this.hasAllowedExtension(file.name, this.ALLOWED_VIDEO_EXTENSIONS)) {
      this.alert.error('Unsupported video format. Please choose an MP4, MPEG, WEBM, MOV, AVI, or MKV file.');
      input.value = '';
      return;
    }
    if (file.size > this.MAX_VIDEO_SIZE_BYTES) {
      this.alert.error(`Video "${file.name}" exceeds the 50MB upload limit.`);
      input.value = '';
      return;
    }
    if (!this.VideoFile && this.totalNewUploadFilesCount(1) > this.MAX_GALLERY_IMAGES) {
      this.alert.error('Maximum of 10 uploaded files allowed in a single save.');
      input.value = '';
      return;
    }

    if (this.videoPreviewUrl && this.videoPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(this.videoPreviewUrl);
    }
    this.VideoFile = file;
    this.videoRemoved = false;
    this.videoPreviewUrl = URL.createObjectURL(file);
    this.cdr.detectChanges();
    input.value = '';
  }

  removeVideo() {
    this.alert.confirm("Are you sure you want to remove the video?").then((result) => {
      if (result.isConfirmed) {
        if (this.videoPreviewUrl && this.videoPreviewUrl.startsWith('blob:')) {
          URL.revokeObjectURL(this.videoPreviewUrl);
        }
        this.VideoFile = null;
        this.videoPreviewUrl = null;
        this.existingVideoUrl = null;
        this.existingVideoRawPath = null;
        this.videoRemoved = this.Update_button;
        if (this.videoFileInput?.nativeElement) {
          this.videoFileInput.nativeElement.value = '';
        }
        this.cdr.detectChanges();
      }
    });
  }

  AddNewUser() {
    this.SelectedProductId = null;
    this.Update_button = false;
    this.Product_Forms = true;
    this.showAdditionalAttributes = false;
    this.variantSelectionError = '';
    this.imageRemoved = false;
    this.videoRemoved = false;
    this.existingImageRawPath = null;
    this.existingVideoRawPath = null;
    this.variants.clear();
    this.attributeValues.clear();
    this.unitConversions.clear();
    this.SelectedAttrValues = {};
    this.SavedVariantDataMap = {};
    this.SelectedVariantAttributeIds = [];
    this.SingleAttrValuesByRow = {};
    this.ImageFile = null;
    this.imagePreviewUrl = null;
    this.existingImageUrl = null;
    this.primaryImageLoadFailed = false;
    this.GalleryFiles = [];
    this.GalleryPreviews = [];
    this.ExistingGalleryImages = [];
    this.failedGalleryIndices.clear();
    this.VideoFile = null;
    this.videoPreviewUrl = null;
    this.existingVideoUrl = null;
    this.ProductForm.reset({
      product_type: 'single',
      sale_channel: 'both',
      base_unit: 'Piece',
      status: 'Draft',
      low_stock_threshold: 5,
      critical_stock_threshold: 2
    });
    this.ProductForm.markAsPristine();
    this.ProductForm.markAsUntouched();
    this.addAttrValueRow();
    this.cdr.detectChanges();
  }

  editUser(product: any) {
    if (product?.is_deleted || this.selectedStatusFilter === 'deleted') {
      this.alert.confirm("This product is currently in Trash. Do you want to restore it from trash?").then((result) => {
        if (result.isConfirmed) {
          this.restoreUser(product);
        }
      });
      return;
    }

    this.SelectedProductId = product?.id;
    this.Product_Forms = true;
    this.Update_button = true;
    this.populateFormForEdit(product);

    if (product?.id) {
      this.commonService.invalidateCacheForEndpoint(`products/${product.id}`);
      this.commonService.getApi(`products/${product.id}`).subscribe({
        next: (res: any) => {
          const fresh = unwrapSingleRecord<any>(res, null);
          if (fresh && this.Product_Forms && this.SelectedProductId === product.id && !this.ProductForm.dirty) {
            this.populateFormForEdit(fresh);
          }
        },
        error: () => {
          // Keep initial row data if detail fetch is unavailable
        }
      });
    }
  }

  private populateFormForEdit(product: any) {
    const prevPrimaryUrl = this.existingImageUrl;
    const prevPrimaryFailed = this.primaryImageLoadFailed;
    const prevFailedGalleryUrls = new Set<string>();
    this.ExistingGalleryImages.forEach((img, idx) => {
      if (this.failedGalleryIndices.has(idx)) {
        const resolved = toFileUrl(img);
        if (resolved) prevFailedGalleryUrls.add(resolved);
      }
    });

    this.variants.clear();
    this.attributeValues.clear();
    this.SelectedAttrValues = {};
    this.SavedVariantDataMap = {};
    this.SingleAttrValuesByRow = {};

    this.existingImageRawPath = extractFilePath(product?.image);
    this.existingImageUrl = toFileUrl(product?.image);
    this.imageRemoved = false;
    this.primaryImageLoadFailed = Boolean(
      prevPrimaryFailed && this.existingImageUrl && this.existingImageUrl === prevPrimaryUrl
    );
    this.ExistingGalleryImages = parseImageList(product?.images);
    this.failedGalleryIndices.clear();
    this.ExistingGalleryImages.forEach((img, idx) => {
      const resolved = toFileUrl(img);
      if (resolved && prevFailedGalleryUrls.has(resolved)) {
        this.failedGalleryIndices.add(idx);
      }
    });
    this.existingVideoRawPath = extractFilePath(product?.video);
    this.existingVideoUrl = toFileUrl(product?.video);
    this.videoRemoved = false;
    this.ImageFile = null;
    this.imagePreviewUrl = null;
    this.GalleryFiles = [];
    this.GalleryPreviews = [];
    if (this.videoPreviewUrl && this.videoPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(this.videoPreviewUrl);
    }
    this.VideoFile = null;
    this.videoPreviewUrl = null;

    this.ProductForm.patchValue({
      name: product?.name,
      description: product?.description,
      category: product?.category,
      base_unit: product?.base_unit || 'Piece',
      price: product?.price,
      // Pricing tiers — only patched if user can view purchase cost
      ...(this.perm.canViewPurchaseCost() ? {
        purchase_cost:   product?.purchase_cost   ?? '',
        retail_price:    product?.retail_price    ?? '',
        wholesale_price: product?.wholesale_price ?? '',
        dealer_price:    product?.dealer_price    ?? ''
      } : {}),
      stock_in_hand: product?.stock_in_hand ?? product?.stock,
      barcode: product?.barcode,
      product_type: product?.product_type || 'single',
      sale_channel: product?.sale_channel || 'both',
      status: product?.status || 'Draft',
      low_stock_threshold: product?.low_stock_threshold ?? 5,
      critical_stock_threshold: product?.critical_stock_threshold ?? 2,
      manufacture_date: parseDateFromDDMMYYYY(product?.manufacture_date),
      expiry_date: parseDateFromDDMMYYYY(product?.expiry_date)
    });
    this.ProductForm.markAsPristine();
    this.ProductForm.markAsUntouched();
    this.variantSelectionError = '';

    this.unitConversions.clear();
    if (product?.unitConversions?.length) {
      product.unitConversions.forEach((uc: any) => {
        const matchedUnit = this.unitOptions.find(
          u => u.name.toLowerCase() === String(uc.unit_name || '').toLowerCase()
        );
        this.unitConversions.push(this.fb.group({
          id: [uc.id || null],
          unit_name: [uc.unit_name, Validators.required],
          unit_symbol: [uc.unit_symbol || uc.unit_name],
          category: [uc.category || matchedUnit?.category || 'COUNT'],
          conversion_to_base: [uc.conversion_to_base, [Validators.required, Validators.min(0.000001)]],
          is_sale_unit: [uc.is_sale_unit !== false],
          is_purchase_unit: [uc.is_purchase_unit !== false]
        }));
      });
    }

    if (product?.product_type === 'variant' && product?.variants?.length) {
      // Rebuild SelectedAttrValues and SavedVariantDataMap from existing variants
      this.SavedVariantDataMap = {};
      product.variants.forEach((v: any) => {
        const attrId = v?.ProductAttributeId;
        const valId = v?.ProductAttributeValueId;
        if (!attrId || !valId) return;
        const key = `${attrId}_${valId}`;
        this.SavedVariantDataMap[key] = { Id: v.Id, Price: v.Price, Stock: v.Stock, Barcode: v.Barcode };
        if (!this.SelectedAttrValues[attrId]) {
          this.SelectedAttrValues[attrId] = [];
        }
        if (!this.SelectedAttrValues[attrId].includes(valId)) {
          this.SelectedAttrValues[attrId].push(valId);
        }
      });
      this.SelectedVariantAttributeIds = Object.keys(this.SelectedAttrValues).map(Number);
      this.loadAllAttributeValues();
      this.regenerateVariantsFromSelection();
    }

    const extraAttrs: any[] = product?.Attributes || [];

    if (extraAttrs.length) {
      this.showAdditionalAttributes = true;
      extraAttrs.forEach((av: any, index: number) => {
        this.attributeValues.push(this.fb.group({
          ProductAttributeId: [av?.ProductAttributeId || null],
          ProductAttributeValueId: [av?.ProductAttributeValueId || null]
        }));
        this.SingleAttrValuesByRow[index] = [];
        if (av?.ProductAttributeId) {
          this.onSingleAttrRowChange(av.ProductAttributeId, index, av?.ProductAttributeValueId);
        }
      });
    } else {
      this.showAdditionalAttributes = false;
      this.addAttrValueRow();
    }
    this.cdr.detectChanges();
  }

  viewItem(product: any, dialogTitle: string = 'Product Details') {
    this.commonService.invalidateCacheForEndpoint(`products/${product?.id}`);
    this.commonService.getApi(`products/${product?.id}`).subscribe({
      next: (res: any) => {
        const data = unwrapSingleRecord<any>(res, product);
        const galleryUrls = parseImageList(data?.images)
          .map((img) => toFileUrl(img))
          .filter((url): url is string => Boolean(url));
        const primaryImageUrl = toFileUrl(getProductPrimaryImage(data));
        const variantsSummary = (data?.variants || [])
          .map((v: any) => `${v?.ProductAttribute?.Name ?? ''}: ${v?.ProductAttributeValue?.Name ?? ''} (Stock ${v?.Stock ?? 0}, Price ${v?.Price ?? 0}${v?.Barcode ? ', Barcode ' + v.Barcode : ''})`)
          .join(' | ');
        const attributesSummary = (data?.Attributes || [])
          .map((a: any) => `${a?.AttributeName ?? ''}: ${a?.AttributeValue ?? ''}`)
          .join(' | ');
        const unitConvSummary = (data?.unitConversions || [])
          .map((u: any) => `1 ${u.unit_name} (${u.unit_symbol || u.unit_name}) = ${u.conversion_to_base} ${data?.base_unit || 'Base'}`)
          .join(' | ');

        const fields: any[] = [
          { label: 'Name', value: data?.name },
          { label: 'Description', value: data?.description },
          { label: 'Category', value: data?.category },
          { label: 'Base Unit', value: data?.base_unit || 'Piece' },
          { label: 'Selling Price', value: data?.price },
          ...(this.perm.canViewPurchaseCost() ? [
            { label: 'Purchase Cost', value: data?.purchase_cost },
            { label: 'Retail Price', value: data?.retail_price },
            { label: 'Wholesale Price', value: data?.wholesale_price },
            { label: 'Dealer Price', value: data?.dealer_price },
          ] : []),
          { label: 'Stock In Hand', value: data?.stock_in_hand ?? data?.stock },
          { label: 'Low / Critical Stock', value: `${data?.low_stock_threshold ?? 5} / ${data?.critical_stock_threshold ?? 2}` },
          { label: 'Barcode', value: data?.barcode },
          { label: 'Product Type', value: data?.product_type },
          { label: 'Sale Channel', value: data?.sale_channel },
          { label: 'Manufacture Date', value: this.formatDisplayDate(data?.manufacture_date) },
          { label: 'Expiry Date', value: this.formatDisplayDate(data?.expiry_date) },
          { label: 'Approval State', value: data?.approval_status },
          { label: 'Status', value: data?.status },
        ];

        if (data?.creator) {
          fields.push({
            label: 'Created By',
            value: data.creator.username || data.creator.name || data.creator.email || `User #${data.creator.id}`
          });
        }
        if (data?.approved_by) {
          fields.push({ label: 'Approved By ID', value: data?.approved_by });
          fields.push({ label: 'Approved At', value: data?.approved_at ? new Date(data.approved_at).toLocaleString() : '' });
        }
        if (data?.rejected_by) {
          fields.push({ label: 'Rejected By ID', value: data?.rejected_by });
          fields.push({ label: 'Rejected At', value: data?.rejected_at ? new Date(data.rejected_at).toLocaleString() : '' });
          fields.push({ label: 'Rejection Reason', value: data?.rejection_reason });
        }

        if (unitConvSummary) {
          fields.push({ label: 'Unit Conversions', value: unitConvSummary });
        }

        if (data?.product_type !== 'single') {
          fields.push({ label: 'Variants', value: variantsSummary || undefined });
        }

        fields.push(
          { label: 'Attributes', value: attributesSummary || undefined },
          { label: 'Image', value: primaryImageUrl, isImage: true },
          { label: 'Gallery Images', value: galleryUrls, isImageList: true },
          { label: 'Video', value: toFileUrl(data?.video), isVideo: true }
        );

        const dialogRef = this.dialog.open(ViewDetailsDialog, {
          width: '760px',
          maxWidth: '95vw',
          maxHeight: '90vh',
          panelClass: 'premium-dialog-extended',
          data: {
            title: dialogTitle,
            fields: fields,
          },
        });

        const canApprove = this.perm.canApproveProducts();
        if (canApprove && !data?.is_deleted && (data?.approval_status === 'Pending Approval' || data?.approval_status === 'Approved' || data?.approval_status === 'Draft')) {
          dialogRef.afterClosed().subscribe(() => {
            setTimeout(() => this.showApprovalActions(data), 150);
          });
        }
      },
      error: (err: any) => {
        this.alert.error(getErrorMessage(err, 'Could not load product details.'));
      }
    });
  }

  toggleProductStatus(product: any) {
    if (!product?.id || this.isTrashMode(product)) return;
    const isCurrentlyActive = String(product?.status || '').toLowerCase() === 'active';
    const nextStatus = isCurrentlyActive ? 'inactive' : 'active';
    const actionLabel = isCurrentlyActive ? 'deactivate' : 'activate';

    this.alert.confirm(`Do you want to ${actionLabel} "${product.name}"?`).then((result) => {
      if (result.isConfirmed) {
        this.commonService.putApi(`products/${product.id}/status`, { status: nextStatus }).subscribe({
          next: (res: any) => {
            this.alert.success(res?.message || `Product marked as ${nextStatus}`);
            this.getProducts(undefined, true);
          },
          error: (err: any) => {
            this.alert.error(getErrorMessage(err, `Could not ${actionLabel} product`));
          }
        });
      }
    });
  }

  publishProduct(product: any) {
    if (!product?.id) return;
    this.alert.confirm(`Publish "${product.name}" to live catalogue?`, 'Publish Product', 'Publish').then((result) => {
      if (result.isConfirmed) {
        this.commonService.putApi(`products/${product.id}/approve`, { action: 'PUBLISH' }).subscribe({
          next: (res: any) => {
            this.alert.success(res?.message || 'Product published successfully');
            this.getProducts(undefined, true);
          },
          error: (err: any) => this.alert.error(getErrorMessage(err, 'Could not publish product'))
        });
      }
    });
  }

  approveOrRejectProduct(product: any, action: 'APPROVE' | 'REJECT') {
    if (!product?.id) return;
    if (action === 'APPROVE') {
      this.alert.confirm(`Approve "${product.name}"?`, 'Approve Product', 'Approve').then((result) => {
        if (result.isConfirmed) {
          this.commonService.putApi(`products/${product.id}/approve`, { action: 'APPROVE' }).subscribe({
            next: (res: any) => {
              this.alert.success(res?.message || 'Product approved successfully');
              this.getProducts(undefined, true);
            },
            error: (err: any) => this.alert.error(getErrorMessage(err, 'Could not approve product'))
          });
        }
      });
    } else {
      this.alert.prompt({
        title: 'Rejection Reason',
        label: `Provide reason for rejecting "${product.name}"`,
        placeholder: 'Enter reason...',
        validatorText: 'You must enter a reason!'
      }).then((inputResult: any) => {
        if (inputResult.isConfirmed) {
          this.commonService.putApi(`products/${product.id}/approve`, {
            action: 'REJECT',
            rejection_reason: inputResult.value,
            comment: inputResult.value
          }).subscribe({
            next: (res: any) => {
              this.alert.success(res?.message || 'Product rejected successfully');
              this.getProducts(undefined, true);
            },
            error: (err: any) => this.alert.error(getErrorMessage(err, 'Could not reject product'))
          });
        }
      });
    }
  }

  showApprovalActions(product: any) {
    const states = {
      DRAFT: 'Draft',
      PENDING: 'Pending Approval',
      APPROVED: 'Approved',
      PUBLISHED: 'Published',
      REJECTED: 'Rejected'
    };

    if (product.approval_status === states.DRAFT) {
      this.alert.confirm(`Submit "${product.name}" for Admin Approval?`, 'Submit for Approval', 'Submit').then((result) => {
        if (result.isConfirmed) {
          this.commonService.putApi(`products/${product.id}/status`, { status: states.PENDING }).subscribe({
            next: (res: any) => {
              this.alert.success(res?.message || 'Product submitted for approval successfully');
              this.getProducts(undefined, true);
            },
            error: (err: any) => this.alert.error(getErrorMessage(err, 'Could not submit product for approval'))
          });
        }
      });
    } else if (product.approval_status === states.PENDING) {
      this.alert.fire({
        title: 'Review Product Approval',
        text: `Do you want to Approve or Reject "${product.name}"?`,
        icon: 'question',
        showConfirmButton: true,
        showCancelButton: true,
        confirmButtonText: 'Approve',
        cancelButtonText: 'Reject',
        showCloseButton: true
      }).then((result: any) => {
        if (result.isConfirmed) {
          this.commonService.putApi(`products/${product.id}/approve`, { action: 'APPROVE' }).subscribe({
            next: (res: any) => {
              this.alert.success(res?.message || 'Product approved successfully');
              this.getProducts(undefined, true);
            },
            error: (err: any) => this.alert.error(getErrorMessage(err, 'Could not approve product'))
          });
        } else if (result.dismiss === 'cancel') {
          this.approveOrRejectProduct(product, 'REJECT');
        }
      });
    } else if (product.approval_status === states.APPROVED) {
      this.publishProduct(product);
    }
  }

  deleteUser(product: any) {
    const isDeleted = this.isTrashMode(product);
    const confirmMsg = isDeleted
      ? `Permanently delete "${product?.name || 'this product'}"? This cannot be undone and removes its media files.`
      : `Move "${product?.name || 'this product'}" to Trash?`;
    this.alert.deleteConfirm(
      confirmMsg,
      isDeleted ? 'Permanently Delete Product?' : 'Move Product to Trash?'
    ).then((result) => {
      if (result.isConfirmed) {
        const url = isDeleted ? `products/${product?.id}?permanent=true` : `products/${product?.id}`;
        this.commonService.deleteApi(url).subscribe({
          next: (res: any) => {
            this.alert.success(res?.message || (isDeleted ? 'Product permanently deleted' : 'Product moved to trash successfully'));
            this.getProducts(undefined, true);
          },
          error: (err: any) => this.alert.error(getErrorMessage(err, isDeleted ? 'Could not permanently delete product' : 'Could not move product to trash'))
        });
      }
    });
  }

  restoreUser(product: any) {
    this.alert.confirm(`Restore "${product?.name || 'this product'}" from Trash?`, 'Restore Product', 'Restore').then((result) => {
      if (result.isConfirmed) {
        this.commonService.putApi(`products/${product?.id}/restore`, {}).subscribe({
          next: (res: any) => {
            this.alert.success(res?.message || 'Product restored successfully');
            this.getProducts(undefined, true);
          },
          error: (err: any) => this.alert.error(getErrorMessage(err, 'Could not restore product'))
        });
      }
    });
  }

  exportProducts(format: 'csv' | 'json' = 'csv') {
    const url = `${this.commonService.apiUrl}/products/export`;
    this.http.get(url, { params: { format }, responseType: 'blob' }).subscribe({
      next: (blob: Blob) => {
        const objectUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = objectUrl;
        link.download = format === 'json' ? 'products-export.json' : 'products-export.csv';
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      },
      error: (err: any) => {
        if (err?.error instanceof Blob) {
          err.error.text().then((text: string) => {
            try {
              const parsed = JSON.parse(text);
              this.alert.error(getErrorMessage({ error: parsed, status: err.status }, 'Could not export products.'));
            } catch {
              this.alert.error(getErrorMessage(err, 'Could not export products.'));
            }
          });
        } else {
          this.alert.error(getErrorMessage(err, 'Could not export products.'));
        }
      }
    });
  }

  downloadImportTemplate() {
    const csvSample = [
      'name,price,stock,barcode,category,description,base_unit,product_type,sale_channel,status,manufacture_date,expiry_date',
      '"Sample Wireless Mouse",799,50,8901234567890,"Electronics","Ergonomic wireless mouse","Piece",single,both,active,2026-01-01,2028-01-01'
    ].join('\n');
    const blob = new Blob([csvSample], { type: 'text/csv;charset=utf-8;' });
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = 'products-import-template.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  }

  triggerImport() {
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = '.csv,.json';
    fileInput.onchange = (e: any) => {
      const file: File | undefined = e.target?.files?.[0];
      if (!file) return;

      const lowerName = file.name.toLowerCase();
      if (lowerName.endsWith('.csv')) {
        const fd = new FormData();
        fd.append('file', file);
        this.isLoading = true;
        this.commonService.postFormData('products/import', fd).subscribe({
          next: (res: any) => {
            this.isLoading = false;
            this.handleImportSuccess(res);
          },
          error: (err: any) => {
            this.isLoading = false;
            this.alert.error(getErrorMessage(err, 'Could not import CSV file. Please verify columns and values.'));
            this.cdr.detectChanges();
          }
        });
        return;
      }

      if (lowerName.endsWith('.json')) {
        const reader = new FileReader();
        reader.onload = (event: any) => {
          try {
            const parsed = JSON.parse(String(event.target?.result || ''));
            const products = Array.isArray(parsed) ? parsed : parsed?.products;
            if (!Array.isArray(products) || products.length === 0) {
              this.alert.error('JSON file must contain a non-empty array of products.');
              return;
            }
            this.isLoading = true;
            this.commonService.postApi('products/import', { products }).subscribe({
              next: (res: any) => {
                this.isLoading = false;
                this.handleImportSuccess(res);
              },
              error: (err: any) => {
                this.isLoading = false;
                this.alert.error(getErrorMessage(err, 'Could not import JSON products.'));
                this.cdr.detectChanges();
              }
            });
          } catch (err: any) {
            this.alert.error(`Invalid JSON file: ${err?.message || 'Unable to parse the selected JSON file.'}`);
          }
        };
        reader.readAsText(file);
        return;
      }

      this.alert.error('Unsupported file format. Please upload a .csv or .json file.');
    };
    fileInput.click();
  }

  private handleImportSuccess(res: any) {
    const imported = Number(res?.data?.imported ?? res?.imported ?? 0);
    const failed = Number(res?.data?.failed ?? res?.failed ?? 0);
    const errors: any[] = res?.data?.errors || res?.errors || [];

    if (failed > 0) {
      const sampleErrors = errors
        .slice(0, 5)
        .map((e: any) => `Row ${e?.row ?? '?'}: ${this.escapeHtml(e?.error || 'Invalid data')}`)
        .join('<br>');
      this.alert.fire({
        icon: imported > 0 ? 'warning' : 'error',
        title: `Import Complete (${imported} Imported, ${failed} Failed)`,
        html: `<div style="text-align:left;font-size:13px;">${sampleErrors}${errors.length > 5 ? '<br>...and more errors.' : ''}</div>`,
        confirmButtonText: 'OK'
      });
    } else {
      this.alert.success(res?.message || `${imported || 'Products'} imported successfully`);
    }
    this.getProducts(undefined, true);
  }

  cancelProduct() {
    this.Product_Forms = false;
    this.Update_button = false;
    this.isSubmitting = false;
    this.SelectedProductId = null;
    this.showAdditionalAttributes = false;
    this.variantSelectionError = '';
    this.variants.clear();
    this.attributeValues.clear();
    this.unitConversions.clear();
    this.SelectedAttrValues = {};
    this.SavedVariantDataMap = {};
    this.SelectedVariantAttributeIds = [];
    this.SingleAttrValuesByRow = {};
    this.ImageFile = null;
    this.imagePreviewUrl = null;
    this.existingImageUrl = null;
    this.existingImageRawPath = null;
    this.imageRemoved = false;
    this.primaryImageLoadFailed = false;
    this.GalleryFiles = [];
    this.GalleryPreviews = [];
    this.ExistingGalleryImages = [];
    this.failedGalleryIndices.clear();
    if (this.videoPreviewUrl && this.videoPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(this.videoPreviewUrl);
    }
    this.VideoFile = null;
    this.videoPreviewUrl = null;
    this.existingVideoUrl = null;
    this.existingVideoRawPath = null;
    this.videoRemoved = false;
    this.formFocus.clearGuidedFocus(this.productFormRef?.nativeElement);
    this.ProductForm.reset({
      product_type: 'single',
      sale_channel: 'both',
      base_unit: 'Piece',
      status: 'Draft',
      low_stock_threshold: 5,
      critical_stock_threshold: 2
    });
    this.ProductForm.markAsPristine();
    this.ProductForm.markAsUntouched();
  }

  submit(form: FormGroup) {
    if (this.isSubmitting) return;

    // Normalize leading/trailing spaces on text controls before validating
    const rawBarcode = form.get('barcode')?.value;
    if (typeof rawBarcode === 'string' && rawBarcode !== rawBarcode.trim()) {
      form.get('barcode')?.setValue(rawBarcode.trim(), { emitEvent: false });
    }
    const rawName = form.get('name')?.value;
    if (typeof rawName === 'string' && rawName.trim() !== rawName && rawName.trim().length > 0) {
      form.get('name')?.setValue(rawName.trim(), { emitEvent: false });
    }
    form.updateValueAndValidity();

    if (form.invalid) {
      form.markAllAsTouched();
      this.cdr.detectChanges();
      this.formFocus.focusFirstInvalid(this.productFormRef?.nativeElement);
      return;
    }

    const value = form.value;

    if (value.product_type === 'variant' && (!value.variants || value.variants.length === 0)) {
      this.variantSelectionError = 'Please select at least one Variant Attribute and Value to configure variants.';
      this.cdr.detectChanges();
      const attrEl = document.getElementById('variant-attr-select');
      if (attrEl) {
        attrEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        attrEl.focus();
      }
      return;
    }
    this.variantSelectionError = '';

    if (value.product_type === 'variant' && value.variants?.length) {
      const barcodes = new Set<string>();
      for (let i = 0; i < value.variants.length; i++) {
        const v = value.variants[i];
        if (v.Barcode && String(v.Barcode).trim()) {
          const bc = String(v.Barcode).trim();
          if (barcodes.has(bc)) {
            this.alert.error(
              `Duplicate barcode "${bc}" found in variant #${i + 1}. Each variant must have a unique 8–14 digit barcode.`,
              'Duplicate Variant Barcode'
            );
            return;
          }
          barcodes.add(bc);
        }
      }
    }

    this.isSubmitting = true;

    const user = this.authService.getUser();
    const formData = new FormData();
    formData.append('name', String(value.name || '').trim());
    formData.append('description', String(value.description || '').trim());
    formData.append('category', value.category || '');
    formData.append('base_unit', value.base_unit || 'Piece');
    formData.append('price', value.price);
    formData.append('stock', value.stock_in_hand);
    formData.append('stock_in_hand', value.stock_in_hand);
    formData.append('barcode', String(value.barcode || '').trim());
    formData.append('product_type', value.product_type);
    formData.append('sale_channel', value.sale_channel || 'both');
    // Branch/below users always submit as Draft and require admin approval
    const effectiveStatus = this.perm.isBranchOrBelow() ? 'Draft' : value.status;
    formData.append('status', effectiveStatus);
    formData.append('low_stock_threshold', String(value.low_stock_threshold ?? 5));
    formData.append('critical_stock_threshold', String(value.critical_stock_threshold ?? 2));
    formData.append('manufacture_date', this.toISODateString(value.manufacture_date));
    formData.append('expiry_date', this.toISODateString(value.expiry_date));
    formData.append('registration_id', this.getRegistrationId() || '');

    const uConversions = (value.unitConversions || []).map((uc: any) => {
      const matchedUnit = this.unitOptions.find(
        u => u.name.toLowerCase() === String(uc.unit_name || '').toLowerCase()
      );
      return {
        ...(uc.id ? { id: uc.id } : {}),
        unit_name: uc.unit_name,
        unit_symbol: uc.unit_symbol || matchedUnit?.symbol || uc.unit_name,
        category: uc.category || matchedUnit?.category || 'COUNT',
        conversion_to_base: Number(uc.conversion_to_base) || 1.0,
        is_sale_unit: uc.is_sale_unit !== false,
        is_purchase_unit: uc.is_purchase_unit !== false
      };
    });
    formData.append('unit_conversions', JSON.stringify(uConversions));

    // Tiered pricing — only admins can set/clear purchase cost / dealer pricing
    if (this.perm.canViewPurchaseCost()) {
      const tierFields = ['purchase_cost', 'retail_price', 'wholesale_price', 'dealer_price'] as const;
      for (const field of tierFields) {
        const val = value[field];
        if (val !== null && val !== undefined && val !== '') {
          formData.append(field, String(val));
        } else if (this.Update_button) {
          formData.append(field, '');
        }
      }
    }

    if (user?.company_id || user?.companyId) {
      formData.append('company_id', String(user.company_id || user.companyId));
    }
    if (user?.branch_id || user?.branchId) {
      formData.append('branch_id', String(user.branch_id || user.branchId));
    }
    if (user?.id || user?.userId) {
      formData.append('user_id', String(user.id || user.userId));
    }

    const companyId = Number(user?.company_id ?? user?.companyId ?? 0) || 0;
    const mappedVariants = value.product_type === 'variant'
      ? (value.variants || []).map((v: any) => ({
          ...(v.Id ? { Id: v.Id } : {}),
          CompanyId: v.CompanyId ?? companyId,
          ProductAttributeId: Number(v.ProductAttributeId),
          ProductAttributeValueId: Number(v.ProductAttributeValueId),
          Barcode: v.Barcode ? String(v.Barcode).trim() : null,
          Price: Number(v.Price),
          Stock: Number(v.Stock)
        }))
      : [];
    formData.append('variants', JSON.stringify(mappedVariants));

    // Build attribute_values from FormArray — applies to both single and variant
    const attrValuePairs: { ProductAttributeId: number; ProductAttributeValueId: number }[] = [];
    (value.attributeValues || []).forEach((av: any) => {
      if (av?.ProductAttributeId && av?.ProductAttributeValueId) {
        attrValuePairs.push({
          ProductAttributeId: Number(av.ProductAttributeId),
          ProductAttributeValueId: Number(av.ProductAttributeValueId)
        });
      }
    });
    formData.append('attribute_values', JSON.stringify(attrValuePairs));

    if (this.ImageFile) {
      formData.append('image', this.ImageFile);
    } else if (this.Update_button) {
      formData.append('existing_image', this.imageRemoved ? '' : (this.existingImageRawPath || ''));
    }

    this.GalleryFiles.forEach((file) => formData.append('images', file));
    if (this.Update_button) {
      formData.append('existing_images', JSON.stringify(this.ExistingGalleryImages));
    }

    if (this.VideoFile) {
      formData.append('video', this.VideoFile);
    } else if (this.Update_button) {
      formData.append('existing_video', this.videoRemoved ? '' : (this.existingVideoRawPath || ''));
    }

    if (!this.Update_button) {
      this.commonService.postFormData(`products/add`, formData).subscribe({
        next: (res: any) => {
          this.isSubmitting = false;
          clearSafeImageCache();
          const isApprovalQueued = this.perm.isBranchOrBelow() || res?.data?.action_type === 'CREATE';
          if (isApprovalQueued) {
            this.alert.fire({
              icon: 'success',
              title: 'Product Submitted!',
              text: res?.message || 'Your product has been submitted and is awaiting admin approval.',
              confirmButtonText: 'OK'
            });
          } else {
            this.alert.success(res?.message || 'Product Created Successfully');
          }
          this.getProducts(() => this.cancelProduct(), true);
        },
        error: (err: any) => {
          this.isSubmitting = false;
          this.alert.error(getErrorMessage(err, 'Could not create product. Please check the entered details and try again'));
        }
      });
    } else {
      this.commonService.putFormData(`products/${this.SelectedProductId}`, formData).subscribe({
        next: (res: any) => {
          this.isSubmitting = false;
          clearSafeImageCache();
          const isApprovalQueued = this.perm.isBranchOrBelow() || res?.data?.action_type === 'UPDATE';
          if (isApprovalQueued) {
            this.alert.fire({
              icon: 'success',
              title: 'Update Submitted!',
              text: res?.message || 'Your product update has been submitted and is awaiting admin approval.',
              confirmButtonText: 'OK'
            });
          } else {
            this.alert.success(res?.message || 'Product Updated Successfully');
          }
          this.getProducts(() => this.cancelProduct(), true);
        },
        error: (err: any) => {
          this.isSubmitting = false;
          this.alert.error(getErrorMessage(err, 'Could not update product. Please check the entered details and try again'));
        }
      });
    }
  }
}

