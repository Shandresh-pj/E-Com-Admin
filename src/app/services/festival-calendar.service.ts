import { Injectable, signal, effect, OnDestroy } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, Subscription, catchError, of, tap, map } from 'rxjs';
import { environment } from 'src/environment/environment';
import {
  TodayFestivalResponse,
  CalendarFestivalItem,
  UpcomingFestivalItem,
  FestivalItem,
  IndianState
} from '../models/festival.model';
import { FestivalDateService } from './festival-date.service';
import { AuthService } from '../Securities/Services/auth.service';
import { I18nService } from './i18n.service';

const TAMIL_SCRIPT_REGEX = /[\u0B80-\u0BFF]/;

const FESTIVAL_EN_NAME_MAP: Record<string, string> = {
  'pongal': 'Thai Pongal',
  'thai-pongal': 'Thai Pongal',
  'mattupongal': 'Mattu Pongal',
  'mattu-pongal': 'Mattu Pongal',
  'kaanum-pongal': 'Kaanum Pongal',
  'thai-poosam': 'Thaipusam',
  'thaipusam': 'Thaipusam',
  'republic-day': 'Republic Day',
  'independence-day': 'Independence Day',
  'gandhi-jayanti': 'Gandhi Jayanti',
  'tamil-new-year': 'Tamil New Year (Puthandu)',
  'puthandu': 'Tamil New Year (Puthandu)',
  'chithirai-thiruvizha': 'Chithirai Thiruvizha',
  'aadi-perukku': 'Aadi Perukku',
  'vinayagar-chaturthi': 'Vinayagar Chaturthi',
  'ganesh-chaturthi': 'Vinayagar Chaturthi',
  'ayudha-pooja': 'Ayudha Pooja',
  'vijayadashami': 'Vijayadashami',
  'deepavali': 'Deepavali',
  'diwali': 'Deepavali',
  'skanda-sashti': 'Kanda Sashti',
  'kanda-sashti-surasamharam': 'Kanda Sashti Soorasamharam',
  'karthigai-deepam': 'Karthigai Deepam',
  'thiruvannamalai-karthigai-deepam': 'Karthigai Deepam',
  'panguni-uthiram': 'Panguni Uthiram',
  'vaikunta-ekadasi': 'Vaikunta Ekadasi',
  'mahashivaratri': 'Maha Shivaratri',
  'maha-shivaratri': 'Maha Shivaratri',
  'krishna-jayanthi': 'Krishna Jayanthi',
  'gokulashtami': 'Gokulashtami',
  'ramzan': 'Eid al-Fitr (Ramzan)',
  'eid-ul-fitr': 'Eid al-Fitr',
  'bakrid': 'Eid al-Adha (Bakrid)',
  'eid-ul-adha': 'Eid al-Adha',
  'milad-un-nabi': 'Milad-un-Nabi',
  'muharram': 'Muharram',
  'good-friday': 'Good Friday',
  'easter': 'Easter Sunday',
  'christmas': 'Christmas',
  'new-year': 'New Year Day',
  'may-day': 'May Day (Labour Day)',
  'labour-day': 'Labour Day',
  'thiruvalluvar-day': 'Thiruvalluvar Day',
  'uzhavar-thirunal': 'Uzhavar Thirunal',
  'ambedkar-jayanti': 'Dr. Ambedkar Jayanti',
  'buddha-purnima': 'Buddha Purnima',
  'mahavir-jayanti': 'Mahavir Jayanti'
};

@Injectable({
  providedIn: 'root'
})
export class FestivalCalendarService implements OnDestroy {
  private readonly baseUrl = `${environment.apiUrl}/festivals`;
  private readonly adminUrl = `${environment.apiUrl}/admin/festivals`;

  // Reactive State Signals (Tamil Nadu Only)
  public todayFestivalData = signal<TodayFestivalResponse | null>(null);
  public calendarFestivals = signal<CalendarFestivalItem[]>([]);
  public loading = signal<boolean>(false);
  public error = signal<string | null>(null);

  // Tamil Nadu is the sole active regional calendar state (Kerala is hidden)
  public selectedState = signal<string>('TN');

  // Simulation / Preview Mode Date Override (Only allowed for SuperAdmin)
  public activeDateOverride = signal<string | null>(
    localStorage.getItem('svk_festival_date_override') || null
  );

  // States Registry (Tamil Nadu only)
  public availableStates = signal<IndianState[]>(this.getTNStatesFallback());

  private midnightSub?: Subscription;

  constructor(
    private http: HttpClient,
    private dateService: FestivalDateService,
    private auth: AuthService,
    private i18n: I18nService
  ) {
    // If not super admin, strictly clear and ignore any leftover date override
    if (!this.isSuperAdmin()) {
      this.activeDateOverride.set(null);
      try { localStorage.removeItem('svk_festival_date_override'); } catch {}
    }

    // Strictly enforce TN-only state (hide KL / ALL)
    this.selectedState.set('TN');
    try { localStorage.setItem('svk_festival_state', 'TN'); } catch {}

    this.loadStates();
    this.loadTodayFestival().subscribe();
    const currentYear = parseInt(this.dateService.getNowISTDateString().slice(0, 4), 10) || new Date().getFullYear();
    this.loadCalendarFestivals(currentYear);

    // Listen to IST midnight transition to automatically refresh festival for new day
    this.midnightSub = this.dateService.midnightTransition$.subscribe((newDate) => {
      console.log(`[FestivalCalendarService] IST Date transitioned to ${newDate}. Refreshing festival data...`);
      if (!this.activeDateOverride()) {
        this.loadTodayFestival().subscribe();
      }
    });

    // Auto-sync date override to localStorage (SuperAdmin Only)
    effect(() => {
      const override = this.activeDateOverride();
      if (this.isSuperAdmin() && override) {
        localStorage.setItem('svk_festival_date_override', override);
      } else {
        localStorage.removeItem('svk_festival_date_override');
      }
    });
  }

  public isSuperAdmin(): boolean {
    return this.auth.isSuperAdmin();
  }

  ngOnDestroy(): void {
    if (this.midnightSub) this.midnightSub.unsubscribe();
  }

  /**
   * Returns true if a festival item belongs exclusively to Kerala (KL) so it stays hidden.
   */
  public isKeralaOnlyFestival(item: any): boolean {
    if (!item) return false;
    const slug = String(item.slug || '').toLowerCase();
    const animType = String(item.theme?.animation_type || '').toLowerCase();
    const applicable: string[] = Array.isArray(item.applicable_states)
      ? item.applicable_states.map((s: any) => String(s).toUpperCase())
      : [];
    const regional: string[] = Array.isArray(item.regional_holiday_states)
      ? item.regional_holiday_states.map((s: any) => String(s).toUpperCase())
      : [];

    if (applicable.length > 0 && !applicable.includes('TN') && !applicable.includes('ALL') && !applicable.includes('IN')) {
      return true;
    }

    if (regional.length > 0 && regional.every(s => s === 'KL') && !applicable.includes('TN')) {
      return true;
    }

    if (animType === 'kl_cultural' || animType === 'pookalam_boat' || animType === 'attukal') {
      return true;
    }

    if (
      slug.includes('onam') ||
      slug.includes('thiruvonam') ||
      slug.includes('vishu') ||
      slug.includes('attukal') ||
      slug.includes('kerala') ||
      slug.includes('thrissur')
    ) {
      return true;
    }

    return false;
  }

  private sanitizeTodayResponse(data: TodayFestivalResponse | null): TodayFestivalResponse | null {
    if (!data) return null;
    const allFestivals = (data.all_festivals_today || []).filter(f => !this.isKeralaOnlyFestival(f));
    const upcomingFestivals = (data.upcoming_festivals || []).filter(f => !this.isKeralaOnlyFestival(f));
    const mainFestival = data.festival && !this.isKeralaOnlyFestival(data.festival)
      ? data.festival
      : (allFestivals[0] || null);
    const nextFestival = data.next_festival && !this.isKeralaOnlyFestival(data.next_festival)
      ? data.next_festival
      : (upcomingFestivals[0] || null);

    return {
      ...data,
      state_filter: 'TN',
      has_festival: Boolean(mainFestival),
      festival: mainFestival,
      all_festivals_today: allFestivals,
      next_festival: nextFestival,
      upcoming_festivals: upcomingFestivals
    };
  }

  /**
   * Load today's active Tamil Nadu festival based on current IST date.
   */
  public loadTodayFestival(): Observable<TodayFestivalResponse | null> {
    this.loading.set(true);
    this.error.set(null);

    const dateOverride = this.activeDateOverride();
    let url = `${this.baseUrl}/today?state=TN`;
    if (dateOverride) {
      url += `&date=${encodeURIComponent(dateOverride)}`;
    }

    return this.http.get<{ success: boolean; data: TodayFestivalResponse }>(url).pipe(
      map((res: any) => this.sanitizeTodayResponse(res ? (res.data || res) : null)),
      tap((data: TodayFestivalResponse | null) => {
        if (data) {
          this.todayFestivalData.set(data);
        }
        this.loading.set(false);
      }),
      catchError((err) => {
        console.warn('[FestivalCalendarService] Failed to load festival from API:', err);
        this.error.set(this.i18n.translate('festival.load_error'));
        this.loading.set(false);
        return of(null);
      })
    );
  }

  /**
   * Load full dynamic year festival list (Tamil Nadu) from DB for preview switchers & showcases.
   */
  public loadCalendarFestivals(year?: number): void {
    const targetYear = year || parseInt(this.dateService.getNowISTDateString().slice(0, 4), 10) || new Date().getFullYear();
    this.getAnnualCalendar(targetYear, 'TN').subscribe((res) => {
      const list = (res?.festivals || []).filter(f => !this.isKeralaOnlyFestival(f));
      this.calendarFestivals.set(list);
    });
  }

  /**
   * State selection locked to Tamil Nadu ('TN').
   */
  public setSelectedState(_stateCode: string): void {
    if (this.selectedState() !== 'TN') {
      this.selectedState.set('TN');
      this.loadTodayFestival().subscribe();
      this.loadCalendarFestivals();
    }
  }

  /**
   * Set or clear preview date override (SuperAdmin only)
   */
  public setDateOverride(dateStr: string | null): void {
    if (!this.isSuperAdmin() && dateStr !== null) {
      console.warn('[FestivalCalendarService] Unauthorized attempt to override date. SuperAdmin role required.');
      return;
    }
    this.activeDateOverride.set(dateStr);
    this.loadTodayFestival().subscribe();
  }

  /**
   * Update festival metadata dynamically in DB (SuperAdmin only)
   */
  public updateFestival(payload: any): Observable<{ success: boolean; message?: string; data?: any }> {
    if (!this.isSuperAdmin()) {
      return of({ success: false, message: 'SuperAdmin permission required' });
    }
    return this.http.post<{ success: boolean; message?: string; data?: any }>(this.adminUrl, payload).pipe(
      tap(() => {
        this.loadTodayFestival().subscribe();
        const currentYear = parseInt(this.dateService.getNowISTDateString().slice(0, 4), 10) || new Date().getFullYear();
        this.loadCalendarFestivals(currentYear);
      }),
      catchError((err) => {
        console.error('[FestivalCalendarService] Failed to update festival:', err);
        return of({
          success: false,
          message: err?.error?.message || this.i18n.translate('festival.update_error')
        });
      })
    );
  }

  /**
   * Convert an upcoming or calendar DB record into a playable FestivalItem
   */
  public toFestivalItem(item: UpcomingFestivalItem | CalendarFestivalItem): FestivalItem {
    const id = 'festival_id' in item ? item.festival_id : item.id;
    const isTamil = this.i18n.currentLang() === 'ta';
    const displayName = this.getLocalizedName(item);
    return {
      id,
      slug: item.slug,
      name: item.name,
      native_name: item.native_name,
      category: item.category,
      description: item.description,
      significance: item.significance,
      greeting_title: item.greeting_title || (isTamil ? `${displayName} நல்வாழ்த்துக்கள்` : `Happy ${displayName}!`),
      greeting_message: item.greeting_message || item.description,
      default_priority: item.default_priority || 90,
      tithi_name: item.tithi_name,
      panchang_details: 'panchang_details' in item ? item.panchang_details : undefined,
      is_gazetted_holiday: item.is_gazetted_holiday,
      is_restricted_holiday: item.is_restricted_holiday,
      source_reference: 'source_reference' in item
        ? item.source_reference
        : (isTamil ? 'தமிழ்நாடு அரசு / பஞ்சாங்க நாட்காட்டி' : 'Tamil Nadu Govt / Panchangam Calendar'),
      theme: item.theme || {
        theme_name: 'tn_temple_gold',
        animation_type: 'tn_cultural',
        primary_color: '#DC2626',
        secondary_color: '#FDE047',
        accent_color: '#1A0505',
        badge_text: isTamil ? 'இன்றைய திருவிழா' : "Today's Festival",
        badge_icon: 'sparkles',
        illustration_preset: 'tn_kolam'
      }
    };
  }

  /**
   * Fetch annual festival calendar from DB (filtered strictly to Tamil Nadu).
   */
  public getAnnualCalendar(
    year: number,
    _state: string = 'TN',
    category?: string,
    holidayOnly?: boolean
  ): Observable<{ year: number; state: string; total_festivals: number; festivals: CalendarFestivalItem[] }> {
    let url = `${this.baseUrl}/calendar?year=${year}&state=TN`;
    if (category && category !== 'ALL') {
      url += `&category=${encodeURIComponent(category)}`;
    }
    if (holidayOnly) {
      url += `&holidayOnly=true`;
    }

    return this.http.get<{ success: boolean; data: any }>(url).pipe(
      map((res: any) => {
        const data = res?.data || res || { year, state: 'TN', total_festivals: 0, festivals: [] };
        const filtered = (data.festivals || []).filter((f: CalendarFestivalItem) => !this.isKeralaOnlyFestival(f));
        return {
          ...data,
          state: 'TN',
          total_festivals: filtered.length,
          festivals: filtered
        };
      }),
      catchError((err) => {
        console.error('[FestivalCalendarService] Calendar error:', err);
        return of({ year, state: 'TN', total_festivals: 0, festivals: [] });
      })
    );
  }

  /**
   * Load states registry filtered strictly to Tamil Nadu only (hides Kerala).
   */
  public loadStates(): void {
    this.http.get<{ success: boolean; data: IndianState[] }>(`${this.baseUrl}/states`).pipe(
      catchError(() => of({ success: true, data: this.getTNStatesFallback() }))
    ).subscribe((res) => {
      const list = (res?.data || []).filter(s => s.code?.toUpperCase() === 'TN');
      this.availableStates.set(list.length > 0 ? list : this.getTNStatesFallback());
    });
  }

  private getTNStatesFallback(): IndianState[] {
    return [
      { code: 'TN', name: 'Tamil Nadu', region: 'Tamil Nadu' }
    ];
  }

  // ── Bilingual Display Helpers (English & Tamil Reactive via I18nService) ──

  public getSelectedStateLabel(): string {
    return this.i18n.currentLang() === 'ta' ? 'தமிழ்நாடு பண்பாடு' : 'Tamil Nadu';
  }

  public getLocalizedName(item?: { name?: string; native_name?: string; slug?: string } | null): string {
    if (!item) return '';
    const isTamil = this.i18n.currentLang() === 'ta';
    const name = (item.name || '').trim();
    const nativeName = (item.native_name || '').trim();

    if (isTamil) {
      if (nativeName && TAMIL_SCRIPT_REGEX.test(nativeName)) return nativeName;
      if (name && TAMIL_SCRIPT_REGEX.test(name)) return name;
      return nativeName || name;
    }

    // English mode
    if (name && !TAMIL_SCRIPT_REGEX.test(name)) {
      return name;
    }
    if (nativeName && !TAMIL_SCRIPT_REGEX.test(nativeName)) {
      return nativeName;
    }
    const slug = (item.slug || '').toLowerCase().trim();
    if (slug && FESTIVAL_EN_NAME_MAP[slug]) {
      return FESTIVAL_EN_NAME_MAP[slug];
    }
    if (slug) {
      return slug
        .split('-')
        .filter(Boolean)
        .map(w => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
    }
    return name || nativeName;
  }

  public getLocalizedRelativeText(item?: { days_away?: number; relative_text?: string } | null): string {
    if (!item) return '';
    const isTamil = this.i18n.currentLang() === 'ta';
    const days = typeof item.days_away === 'number' ? item.days_away : null;
    if (days !== null) {
      if (days === 0) return isTamil ? 'இன்று' : 'Today';
      if (days === 1) return isTamil ? 'நாளை' : 'Tomorrow';
      if (days > 1) return isTamil ? `${days} நாட்களில்` : `In ${days} days`;
    }
    const raw = (item.relative_text || '').trim();
    if (!isTamil && TAMIL_SCRIPT_REGEX.test(raw)) {
      return 'Upcoming';
    }
    return raw;
  }

  public getLocalizedGreetingTitle(item?: { name?: string; native_name?: string; slug?: string; greeting_title?: string } | null): string {
    if (!item) return '';
    const isTamil = this.i18n.currentLang() === 'ta';
    const raw = (item.greeting_title || '').trim();
    const festName = this.getLocalizedName(item);

    if (isTamil) {
      return raw || (festName ? `${festName} நல்வாழ்த்துக்கள்` : '');
    }
    if (raw && !TAMIL_SCRIPT_REGEX.test(raw)) {
      return raw;
    }
    return festName ? `Happy ${festName}!` : 'Happy Festival!';
  }

  public getLocalizedMessage(item?: { greeting_message?: string; description?: string; name?: string; native_name?: string; slug?: string } | null): string {
    if (!item) return '';
    const isTamil = this.i18n.currentLang() === 'ta';
    const rawMsg = (item.greeting_message || '').trim();
    const rawDesc = (item.description || '').trim();

    if (isTamil) {
      return rawMsg || rawDesc;
    }
    if (rawMsg && !TAMIL_SCRIPT_REGEX.test(rawMsg)) return rawMsg;
    if (rawDesc && !TAMIL_SCRIPT_REGEX.test(rawDesc)) return rawDesc;

    const festName = this.getLocalizedName(item);
    return `Wishing you joy, prosperity, and warmth on ${festName || 'this auspicious occasion'}.`;
  }

  public getLocalizedBadgeText(festivalOrBadge?: FestivalItem | string | null): string {
    const isTamil = this.i18n.currentLang() === 'ta';
    const raw = typeof festivalOrBadge === 'string'
      ? festivalOrBadge.trim()
      : (festivalOrBadge?.theme?.badge_text || '').trim();
    if (isTamil) {
      return raw || 'இன்றைய திருவிழா';
    }
    if (raw && !TAMIL_SCRIPT_REGEX.test(raw)) {
      return raw;
    }
    return "Today's Festival";
  }

  public getLocalizedTithi(tithi?: string | null): string {
    const isTamil = this.i18n.currentLang() === 'ta';
    const raw = (tithi || '').trim();
    if (isTamil) {
      return raw || 'புனிதமான நினைவு நாள்';
    }
    if (raw && !TAMIL_SCRIPT_REGEX.test(raw)) {
      return raw;
    }
    return 'Auspicious Cultural Observance';
  }

  public getLocalizedSourceReference(sourceRef?: string | null): string {
    const isTamil = this.i18n.currentLang() === 'ta';
    const raw = (sourceRef || '').trim();
    if (isTamil) {
      if (!raw || raw.includes('கேரள')) {
        return 'தமிழ்நாடு அரசு / பஞ்சாங்க நாட்காட்டி';
      }
      return raw;
    }
    if (raw && !TAMIL_SCRIPT_REGEX.test(raw) && !raw.toLowerCase().includes('kerala')) {
      return raw;
    }
    return 'Tamil Nadu Govt / Panchangam Calendar';
  }

  public getLocalizedCategoryLabel(category?: string | null): string {
    const key = String(category || '').toUpperCase();
    const isTamil = this.i18n.currentLang() === 'ta';
    switch (key) {
      case 'NATIONAL': return isTamil ? 'தேசியத் திருவிழா' : 'National Festival';
      case 'HINDU': return isTamil ? 'இந்துப் பண்டிகை' : 'Hindu Festival';
      case 'MUSLIM': return isTamil ? 'இஸ்லாமியப் பெருநாள்' : 'Islamic Festival';
      case 'CHRISTIAN': return isTamil ? 'கிறிஸ்தவப் பெருவிழா' : 'Christian Festival';
      case 'BUDDHIST': return isTamil ? 'பௌத்த நன்னாள்' : 'Buddhist Observance';
      case 'JAIN': return isTamil ? 'சமணத் திருநாள்' : 'Jain Festival';
      case 'SIKH': return isTamil ? 'சீக்கியத் திருநாள்' : 'Sikh Festival';
      case 'REGIONAL':
      default:
        return isTamil ? 'தமிழ்நாடு பண்பாடு' : 'Tamil Nadu Culture';
    }
  }
}
