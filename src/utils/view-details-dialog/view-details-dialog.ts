import { ChangeDetectorRef, Component, Inject } from '@angular/core';

import { MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { SafeImageDirective } from 'src/utils/safe-image.directive';

export interface ViewDetailField {
  label: string;
  value: any;
  isImage?: boolean;
  isImageList?: boolean;
  isVideo?: boolean;
}

export interface ViewDetailsDialogData {
  title: string;
  fields: ViewDetailField[];
}

@Component({
  selector: 'app-view-details-dialog',
  standalone: true,
  imports: [MatDialogModule, MatButtonModule, MatIconModule, SafeImageDirective],
  templateUrl: './view-details-dialog.html',
  styleUrl: './view-details-dialog.scss',
})
export class ViewDetailsDialog {
  private failedKeys = new Set<string>();
  private resolvedUrls = new Map<string, string>();

  constructor(
    public dialogRef: MatDialogRef<ViewDetailsDialog>,
    @Inject(MAT_DIALOG_DATA) public data: ViewDetailsDialogData,
    private cdr: ChangeDetectorRef
  ) {}

  getImageList(value: unknown): string[] {
    if (!Array.isArray(value)) return [];
    return value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
  }

  onMediaState(key: string, failed: boolean): void {
    if (failed) {
      this.failedKeys.add(key);
    } else {
      this.failedKeys.delete(key);
    }
    this.cdr.markForCheck();
  }

  onMediaLoaded(key: string, resolvedSrc: string): void {
    if (resolvedSrc) {
      this.resolvedUrls.set(key, resolvedSrc);
    }
  }

  isMediaFailed(key: string): boolean {
    return this.failedKeys.has(key);
  }

  openMediaPreview(key: string, fallbackUrl: string): void {
    const targetUrl = this.resolvedUrls.get(key) || fallbackUrl;
    if (targetUrl) {
      window.open(targetUrl, '_blank', 'noopener,noreferrer');
    }
  }

  close() {
    this.dialogRef.close();
  }
}
