import {
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  Output,
  SimpleChanges,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Subscription } from 'rxjs';
import { Banner } from 'src/app/models/banner.model';
import { BannerService } from 'src/app/services/banner.service';
import { BannerNavigationService } from 'src/app/services/banner-navigation.service';
import { BannerAnalyticsService } from 'src/app/services/banner-analytics.service';
import { toFileUrl } from 'src/utils/file-url';

@Component({
  selector: 'app-dynamic-banner',
  standalone: true,
  imports: [CommonModule, MatButtonModule, MatIconModule],
  templateUrl: './dynamic-banner.component.html',
  styleUrls: ['./dynamic-banner.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DynamicBannerComponent implements OnInit, OnChanges, AfterViewInit, OnDestroy {
  @Input() platform: 'web' | 'mobile' = 'web';
  @Input() categoryId?: number;
  @Input() autoPlay = true;
  @Input() intervalMs = 4500;
  @Input() height = '360px';
  @Input() trackAnalytics = true;
  /** Optional pre-supplied banners (e.g., admin live preview mode). */
  @Input() bannersOverride?: Banner[];
  @Output() bannerClick = new EventEmitter<Banner>();

  banners: Banner[] = [];
  loading = true;
  error: string | null = null;
  activeIndex = 0;
  isHovered = false;
  viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 1280;

  private sub?: Subscription;
  private timerId: ReturnType<typeof setInterval> | null = null;
  private observer?: IntersectionObserver;
  private isVisibleInViewport = false;

  constructor(
    private bannerService: BannerService,
    private navigationService: BannerNavigationService,
    private analyticsService: BannerAnalyticsService,
    private el: ElementRef<HTMLElement>,
    private cdr: ChangeDetectorRef
  ) {}

  @HostListener('window:resize')
  onResize(): void {
    this.viewportWidth = window.innerWidth;
    this.cdr.markForCheck();
  }

  ngOnInit(): void {
    if (this.bannersOverride) {
      this.applyBanners(this.bannersOverride);
    } else {
      this.loadBanners();
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['bannersOverride'] && this.bannersOverride) {
      this.applyBanners(this.bannersOverride);
      return;
    }
    if ((changes['platform'] || changes['categoryId']) && !changes['platform']?.firstChange) {
      this.loadBanners();
    }
  }

  ngAfterViewInit(): void {
    if (typeof IntersectionObserver !== 'undefined') {
      this.observer = new IntersectionObserver(
        (entries) => {
          this.isVisibleInViewport = entries.some((e) => e.isIntersecting && e.intersectionRatio >= 0.5);
          if (this.isVisibleInViewport) {
            this.recordActiveImpression();
          }
        },
        { threshold: [0.5] }
      );
      this.observer.observe(this.el.nativeElement);
    }
  }

  ngOnDestroy(): void {
    this.stopAutoPlay();
    this.sub?.unsubscribe();
    this.observer?.disconnect();
  }

  loadBanners(): void {
    this.loading = true;
    this.error = null;
    this.cdr.markForCheck();

    this.sub?.unsubscribe();
    this.sub = this.bannerService.getPublicBanners(this.platform, this.categoryId).subscribe({
      next: (res) => {
        const list = Array.isArray(res?.data) ? res.data : [];
        this.applyBanners(list);
      },
      error: () => {
        this.loading = false;
        this.error = 'Unable to load promotional banners right now.';
        this.cdr.markForCheck();
      },
    });
  }

  private applyBanners(list: Banner[]): void {
    this.banners = [...list].sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0));
    this.activeIndex = 0;
    this.loading = false;
    this.error = null;
    this.startAutoPlay();
    this.cdr.markForCheck();
    if (this.isVisibleInViewport) {
      this.recordActiveImpression();
    }
  }

  get activeBanner(): Banner | null {
    return this.banners[this.activeIndex] ?? null;
  }

  resolveImage(banner: Banner): string | null {
    let raw: string | null | undefined;
    if (this.platform === 'mobile' || this.viewportWidth < 640) {
      raw = banner.mobile_image_url || banner.tablet_image_url || banner.desktop_image_url;
    } else if (this.viewportWidth < 1024) {
      raw = banner.tablet_image_url || banner.desktop_image_url || banner.mobile_image_url;
    } else {
      raw = banner.desktop_image_url || banner.tablet_image_url || banner.mobile_image_url;
    }
    return toFileUrl(raw || banner.image_url);
  }

  goTo(index: number): void {
    if (!this.banners.length) return;
    this.activeIndex = (index + this.banners.length) % this.banners.length;
    this.recordActiveImpression();
    this.cdr.markForCheck();
  }

  next(): void {
    this.goTo(this.activeIndex + 1);
  }

  prev(): void {
    this.goTo(this.activeIndex - 1);
  }

  onBannerClicked(banner: Banner): void {
    if (this.trackAnalytics && banner.id) {
      this.analyticsService.trackClick(banner.id, this.platform);
    }
    this.bannerClick.emit(banner);
    if (!this.bannersOverride) {
      this.navigationService.navigate(banner);
    }
  }

  onMouseEnter(): void {
    this.isHovered = true;
    this.stopAutoPlay();
  }

  onMouseLeave(): void {
    this.isHovered = false;
    this.startAutoPlay();
  }

  private recordActiveImpression(): void {
    const active = this.activeBanner;
    if (!this.trackAnalytics || !active?.id || this.bannersOverride) return;
    this.analyticsService.trackImpression(active.id, this.platform);
  }

  private startAutoPlay(): void {
    this.stopAutoPlay();
    if (!this.autoPlay || this.banners.length <= 1 || this.isHovered) return;
    this.timerId = setInterval(() => {
      this.next();
    }, Math.max(2000, this.intervalMs));
  }

  private stopAutoPlay(): void {
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  }
}
