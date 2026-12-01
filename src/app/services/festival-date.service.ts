import { Injectable, signal, NgZone, OnDestroy, effect } from '@angular/core';
import { Subject, Observable } from 'rxjs';
import { I18nService } from './i18n.service';

@Injectable({
  providedIn: 'root'
})
export class FestivalDateService implements OnDestroy {
  // Asia/Kolkata (IST) Standard Time Zone
  public readonly TIMEZONE = 'Asia/Kolkata';

  // Signals for real-time reactivity
  public currentISTDate = signal<string>(this.getNowISTDateString());
  public currentISTTime = signal<string>('');
  public formattedISTDateTime = signal<string>('');

  // Emits when IST reaches 00:00:00 midnight
  private midnightSubject$ = new Subject<string>();
  public midnightTransition$: Observable<string> = this.midnightSubject$.asObservable();

  private clockTimer: any = null;
  private midnightTimer: any = null;

  constructor(private ngZone: NgZone, private i18n: I18nService) {
    this.updateClock();
    this.startClock();
    this.scheduleNextMidnightTrigger();

    // Refresh clock formatting immediately when EN <-> TA switches
    effect(() => {
      this.i18n.currentLang();
      this.updateClock();
    });
  }

  ngOnDestroy(): void {
    if (this.clockTimer) clearInterval(this.clockTimer);
    if (this.midnightTimer) clearTimeout(this.midnightTimer);
  }

  /**
   * Returns today's date formatted as 'YYYY-MM-DD' in Asia/Kolkata timezone.
   */
  public getNowISTDateString(targetDate: Date = new Date()): string {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: this.TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    });
    return formatter.format(targetDate);
  }

  /**
   * Return formatted full localized date and IST time string (Tamil or English)
   */
  public getISTDisplayParts(): { timeStr: string; dateStr: string; fullStr: string } {
    const now = new Date();
    const isTamil = this.i18n.currentLang() === 'ta';
    const locale = isTamil ? 'ta-IN' : 'en-IN';
    const tzLabel = isTamil ? '(இந்திய நேரம்)' : '(IST)';

    const timeStr = new Intl.DateTimeFormat('en-GB', {
      timeZone: this.TIMEZONE,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    }).format(now) + ` ${tzLabel}`;

    const dateStr = new Intl.DateTimeFormat(locale, {
      timeZone: this.TIMEZONE,
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    }).format(now);

    return {
      timeStr,
      dateStr,
      fullStr: `${timeStr} | ${dateStr}`
    };
  }

  /**
   * Format any ISO or YYYY-MM-DD date string into active language calendar format
   */
  public formatBannerDate(dateStr: string): string {
    try {
      const [year, month, day] = dateStr.split('-').map(Number);
      const d = new Date(Date.UTC(year, month - 1, day, 6, 0, 0));
      const locale = this.i18n.currentLang() === 'ta' ? 'ta-IN' : 'en-IN';

      return new Intl.DateTimeFormat(locale, {
        timeZone: this.TIMEZONE,
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        weekday: 'short'
      }).format(d);
    } catch {
      return dateStr;
    }
  }

  /**
   * Format short month label in active language (e.g., Dec / டிச.)
   */
  public formatMonthShort(dateStr: string): string {
    try {
      const [year, month, day] = dateStr.split('-').map(Number);
      const d = new Date(Date.UTC(year, month - 1, day, 6, 0, 0));
      const locale = this.i18n.currentLang() === 'ta' ? 'ta-IN' : 'en-US';
      return new Intl.DateTimeFormat(locale, {
        month: 'short',
        timeZone: this.TIMEZONE
      }).format(d);
    } catch {
      return '';
    }
  }

  private startClock(): void {
    // Run outside Angular zone so tick doesn't trigger continuous dirty checks
    this.ngZone.runOutsideAngular(() => {
      this.clockTimer = setInterval(() => {
        const parts = this.getISTDisplayParts();
        const dateString = this.getNowISTDateString();

        this.ngZone.run(() => {
          this.currentISTTime.set(parts.timeStr);
          this.formattedISTDateTime.set(parts.fullStr);

          // Check if date rolled over
          if (dateString !== this.currentISTDate()) {
            this.currentISTDate.set(dateString);
            this.midnightSubject$.next(dateString);
            this.scheduleNextMidnightTrigger();
          }
        });
      }, 1000);
    });
  }

  private updateClock(): void {
    const parts = this.getISTDisplayParts();
    this.currentISTTime.set(parts.timeStr);
    this.formattedISTDateTime.set(parts.fullStr);
  }

  /**
   * Calculates milliseconds until the next 00:00:00 IST midnight and schedules notification.
   */
  private scheduleNextMidnightTrigger(): void {
    if (this.midnightTimer) clearTimeout(this.midnightTimer);

    const now = new Date();
    // Calculate current IST offset in minutes (+330 min for UTC+5:30)
    const istNow = new Date(now.toLocaleString('en-US', { timeZone: this.TIMEZONE }));
    const istMidnight = new Date(istNow);
    istMidnight.setDate(istMidnight.getDate() + 1);
    istMidnight.setHours(0, 0, 1, 0); // 1 second past midnight

    const msUntilMidnight = Math.max(istMidnight.getTime() - istNow.getTime(), 1000);

    this.ngZone.runOutsideAngular(() => {
      this.midnightTimer = setTimeout(() => {
        this.ngZone.run(() => {
          const newDate = this.getNowISTDateString();
          this.currentISTDate.set(newDate);
          this.midnightSubject$.next(newDate);
          this.scheduleNextMidnightTrigger();
        });
      }, msUntilMidnight);
    });
  }
}
