import {
  ChangeDetectorRef,
  Directive,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
} from '@angular/core';
import { TokenService } from 'src/app/Securities/Services/token.service';
import { environment } from 'src/environment/environment';

const FAILED_URL_TTL_MS = 15_000;
const failedUrlCache = new Map<string, number>();
const inFlightBlobFetches = new Map<string, Promise<Blob | null>>();

/**
 * Clears cached failure state in `SafeImageDirective` so newly uploaded or
 * replaced server media URLs are immediately retried without waiting for TTL.
 */
export function clearSafeImageCache(url?: string | null): void {
  if (url) {
    failedUrlCache.delete(url.trim());
    return;
  }
  failedUrlCache.clear();
}

function isUrlRecentlyFailed(url: string): boolean {
  const failedAt = failedUrlCache.get(url);
  if (!failedAt) return false;
  if (Date.now() - failedAt > FAILED_URL_TTL_MS) {
    failedUrlCache.delete(url);
    return false;
  }
  return true;
}

/**
 * Resilient `<img>` loader for uploaded media.
 *
 * Loads the resolved URL directly first; if the browser blocks a cross-origin `<img>`
 * (e.g. backend Helmet `Cross-Origin-Resource-Policy: same-origin` or auth-gated
 * `/uploads`), it automatically retries via CORS `fetch` (and Bearer token if 401/403)
 * and binds a `blob:` URL before signaling failure. Deduplicates concurrent retries
 * and short-TTL caches failed server URLs so repeated views/refreshes do not flood 404s.
 */
@Directive({
  selector: 'img[appSafeImage]',
  standalone: true,
})
export class SafeImageDirective implements OnChanges, OnDestroy {
  @Input('appSafeImage') imageSrc: string | null | undefined = null;

  @Output() imageFailed = new EventEmitter<boolean>();
  @Output() imageLoaded = new EventEmitter<string>();

  private lastAssignedSrc: string | null = null;
  private hasTriedFallback = false;
  private currentObjectUrl: string | null = null;
  private abortController: AbortController | null = null;
  private destroyed = false;

  constructor(
    private el: ElementRef<HTMLImageElement>,
    private tokenService: TokenService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnChanges(changes: SimpleChanges): void {
    if (!changes['imageSrc']) return;

    const nextSrc = (this.imageSrc || '').trim() || null;
    if (nextSrc === this.lastAssignedSrc && !changes['imageSrc'].firstChange) {
      return;
    }

    this.cleanupPending();
    this.hasTriedFallback = false;
    this.lastAssignedSrc = nextSrc;

    const imgEl = this.el.nativeElement;
    if (!nextSrc) {
      imgEl.removeAttribute('src');
      this.emitFailureAsync(nextSrc, true);
      return;
    }

    if (
      !nextSrc.startsWith('data:') &&
      !nextSrc.startsWith('blob:') &&
      isUrlRecentlyFailed(nextSrc)
    ) {
      imgEl.removeAttribute('src');
      this.hasTriedFallback = true;
      this.emitFailureAsync(nextSrc, true);
      return;
    }

    if (!changes['imageSrc'].firstChange) {
      this.emitFailureAsync(nextSrc, false);
    }
    imgEl.src = nextSrc;
  }

  private emitFailureAsync(expectedSrc: string | null, failed: boolean): void {
    void Promise.resolve().then(() => {
      if (this.destroyed || this.lastAssignedSrc !== expectedSrc) return;
      this.imageFailed.emit(failed);
      this.cdr.markForCheck();
    });
  }

  @HostListener('load')
  onLoad(): void {
    if (this.lastAssignedSrc) {
      failedUrlCache.delete(this.lastAssignedSrc);
    }
    this.imageFailed.emit(false);
    this.imageLoaded.emit(this.el.nativeElement.currentSrc || this.el.nativeElement.src);
  }

  @HostListener('error')
  onError(): void {
    if (this.hasTriedFallback || !this.lastAssignedSrc) {
      this.imageFailed.emit(true);
      return;
    }

    this.hasTriedFallback = true;
    const failedSrc = this.lastAssignedSrc;

    if (failedSrc.startsWith('data:') || failedSrc.startsWith('blob:')) {
      this.imageFailed.emit(true);
      return;
    }

    if (isUrlRecentlyFailed(failedSrc)) {
      this.imageFailed.emit(true);
      return;
    }

    void this.tryCorsAndAuthFallback(failedSrc);
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.cleanupPending();
  }

  private async tryCorsAndAuthFallback(originalUrl: string): Promise<void> {
    this.abortController?.abort();
    const controller = new AbortController();
    this.abortController = controller;

    const blob = await this.getOrFetchSharedBlob(originalUrl);
    if (this.destroyed || controller.signal.aborted || this.lastAssignedSrc !== originalUrl) {
      return;
    }

    if (blob) {
      failedUrlCache.delete(originalUrl);
      this.revokeObjectUrl();
      this.currentObjectUrl = URL.createObjectURL(blob);
      this.el.nativeElement.src = this.currentObjectUrl;
      this.cdr.markForCheck();
      return;
    }

    failedUrlCache.set(originalUrl, Date.now());
    this.imageFailed.emit(true);
    this.cdr.markForCheck();
  }

  private getOrFetchSharedBlob(originalUrl: string): Promise<Blob | null> {
    const existing = inFlightBlobFetches.get(originalUrl);
    if (existing) {
      return existing;
    }

    const lookup = (async () => {
      const candidates = this.buildFallbackCandidates(originalUrl);
      for (const candidate of candidates) {
        const blob = await this.fetchImageBlob(candidate);
        if (blob) return blob;
      }
      return null;
    })().finally(() => {
      inFlightBlobFetches.delete(originalUrl);
    });

    inFlightBlobFetches.set(originalUrl, lookup);
    return lookup;
  }

  private buildFallbackCandidates(originalUrl: string): string[] {
    const candidates = [originalUrl];
    const apiBase = (environment.apiUrl || '').replace(/\/+$/, '');
    const rootBase = apiBase.replace(/\/api\/?$/, '');

    // Some deployments mount static uploads under `/api/uploads` instead of `/uploads`.
    if (apiBase && rootBase && apiBase !== rootBase && originalUrl.startsWith(`${rootBase}/uploads/`)) {
      const apiPrefixed = `${apiBase}${originalUrl.slice(rootBase.length)}`;
      if (!candidates.includes(apiPrefixed)) {
        candidates.push(apiPrefixed);
      }
    }
    return candidates;
  }

  private async fetchImageBlob(url: string, signal?: AbortSignal): Promise<Blob | null> {
    try {
      let response = await fetch(url, { mode: 'cors', ...(signal ? { signal } : {}) });
      if ((response.status === 401 || response.status === 403) && !signal?.aborted) {
        const token = this.tokenService.getToken();
        if (token) {
          response = await fetch(url, {
            mode: 'cors',
            headers: { Authorization: `Bearer ${token}` },
            ...(signal ? { signal } : {}),
          });
        }
      }

      if (!response.ok) return null;

      const contentType = (response.headers.get('content-type') || '').toLowerCase();
      if (contentType.includes('text/html') || contentType.includes('application/json')) {
        return null;
      }

      const blob = await response.blob();
      if (blob.size === 0) return null;
      if (blob.type && !blob.type.startsWith('image/') && blob.type !== 'application/octet-stream') {
        return null;
      }

      return blob;
    } catch {
      return null;
    }
  }

  private cleanupPending(): void {
    this.abortController?.abort();
    this.abortController = null;
    this.revokeObjectUrl();
  }

  private revokeObjectUrl(): void {
    if (this.currentObjectUrl) {
      URL.revokeObjectURL(this.currentObjectUrl);
      this.currentObjectUrl = null;
    }
  }
}
