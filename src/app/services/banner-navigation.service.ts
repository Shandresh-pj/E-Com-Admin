import { Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { Banner } from '../models/banner.model';

const DANGEROUS_PROTOCOLS = /^(javascript|data|vbscript|file|blob):/i;

@Injectable({
  providedIn: 'root',
})
export class BannerNavigationService {
  constructor(private router: Router) {}

  isSafeExternalUrl(url: string | null | undefined): boolean {
    if (!url || typeof url !== 'string') return false;
    const trimmed = url.trim();
    if (DANGEROUS_PROTOCOLS.test(trimmed)) return false;
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }

  isSafeInternalPath(path: string | null | undefined): boolean {
    if (!path || typeof path !== 'string') return false;
    const trimmed = path.trim();
    if (DANGEROUS_PROTOCOLS.test(trimmed)) return false;
    return trimmed.startsWith('/') && !trimmed.startsWith('//') && !trimmed.includes('..');
  }

  /**
   * Executes safe dynamic navigation based on backend banner redirect metadata.
   */
  navigate(banner: Banner): boolean {
    if (!banner) return false;

    switch (banner.redirect_type) {
      case 'category':
        if (banner.redirect_target_id) {
          this.router.navigate(['/category'], {
            queryParams: { categoryId: banner.redirect_target_id },
          });
          return true;
        }
        return false;

      case 'subcategory':
        if (banner.redirect_target_id) {
          this.router.navigate(['/category'], {
            queryParams: {
              categoryId: banner.primary_category_id || undefined,
              subcategoryId: banner.redirect_target_id,
            },
          });
          return true;
        }
        return false;

      case 'product':
        if (banner.redirect_target_id) {
          this.router.navigate(['/product'], {
            queryParams: { productId: banner.redirect_target_id },
          });
          return true;
        }
        return false;

      case 'external_url':
        if (this.isSafeExternalUrl(banner.redirect_url)) {
          window.open(banner.redirect_url!.trim(), '_blank', 'noopener,noreferrer');
          return true;
        }
        return false;

      case 'internal_page':
      default:
        if (this.isSafeInternalPath(banner.redirect_url)) {
          this.router.navigateByUrl(banner.redirect_url!.trim());
          return true;
        }
        return false;
    }
  }
}
