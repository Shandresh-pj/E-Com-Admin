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

@Injectable({
  providedIn: 'root'
})
export class FestivalCalendarService implements OnDestroy {
  private readonly baseUrl = `${environment.apiUrl}/festivals`;
  private readonly adminUrl = `${environment.apiUrl}/admin/festivals`;

  // Reactive State Signals (100% DB Dynamic)
  public todayFestivalData = signal<TodayFestivalResponse | null>(null);
  public calendarFestivals = signal<CalendarFestivalItem[]>([]);
  public loading = signal<boolean>(false);
  public error = signal<string | null>(null);

  // User Preferences (TN & KL Cultural States Only: ALL, TN, KL)
  public selectedState = signal<string>(
    localStorage.getItem('svk_festival_state') || 'ALL'
  );

  // Simulation / Preview Mode Date Override (Only allowed for SuperAdmin)
  public activeDateOverride = signal<string | null>(
    localStorage.getItem('svk_festival_date_override') || null
  );

  // States Registry
  public availableStates = signal<IndianState[]>(this.getTNKLStatesFallback());

  private midnightSub?: Subscription;

  constructor(
    private http: HttpClient,
    private dateService: FestivalDateService,
    private auth: AuthService
  ) {
    // If not super admin, strictly clear and ignore any leftover date override
    if (!this.isSuperAdmin()) {
      this.activeDateOverride.set(null);
      try { localStorage.removeItem('svk_festival_date_override'); } catch {}
    }

    // Normalize stored state strictly to ALL | TN | KL
    const storedState = this.selectedState().toUpperCase();
    if (!['ALL', 'TN', 'KL'].includes(storedState)) {
      this.selectedState.set('ALL');
    }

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

    // Auto-sync state selection changes to localStorage
    effect(() => {
      const state = this.selectedState();
      localStorage.setItem('svk_festival_state', state);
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
   * Load today's active TN/KL festival based on current IST date and selected state filter.
   */
  public loadTodayFestival(): Observable<TodayFestivalResponse | null> {
    this.loading.set(true);
    this.error.set(null);

    const state = this.selectedState();
    const dateOverride = this.activeDateOverride();

    let url = `${this.baseUrl}/today?state=${encodeURIComponent(state)}`;
    if (dateOverride) {
      url += `&date=${encodeURIComponent(dateOverride)}`;
    }

    return this.http.get<{ success: boolean; data: TodayFestivalResponse }>(url).pipe(
      map((res: any) => res ? (res.data || res) : null),
      tap((data: TodayFestivalResponse | null) => {
        if (data) {
          this.todayFestivalData.set(data);
        }
        this.loading.set(false);
      }),
      catchError((err) => {
        console.warn('[FestivalCalendarService] Failed to load festival from API:', err);
        this.error.set('திருவிழா நாட்காட்டி தகவல்களைப் பெற முடியவில்லை.');
        this.loading.set(false);
        return of(null);
      })
    );
  }

  /**
   * Load full dynamic year festival list from DB for preview switchers & showcases.
   */
  public loadCalendarFestivals(year?: number): void {
    const targetYear = year || parseInt(this.dateService.getNowISTDateString().slice(0, 4), 10) || new Date().getFullYear();
    this.getAnnualCalendar(targetYear, this.selectedState()).subscribe((res) => {
      const list = res?.festivals || [];
      this.calendarFestivals.set(list);
    });
  }

  /**
   * Update selected state ('ALL', 'TN', 'KL')
   */
  public setSelectedState(stateCode: string): void {
    const normalized = (stateCode || 'ALL').toUpperCase();
    if (this.selectedState() !== normalized) {
      this.selectedState.set(normalized);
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
        return of({ success: false, message: err?.error?.message || 'திருவிழா விவரங்களைப் புதுப்பிக்க முடியவில்லை.' });
      })
    );
  }

  /**
   * Convert an upcoming or calendar DB record into a playable FestivalItem
   */
  public toFestivalItem(item: UpcomingFestivalItem | CalendarFestivalItem): FestivalItem {
    const id = 'festival_id' in item ? item.festival_id : item.id;
    return {
      id,
      slug: item.slug,
      name: item.name,
      native_name: item.native_name,
      category: item.category,
      description: item.description,
      significance: item.significance,
      greeting_title: item.greeting_title || `${item.name} நல்வாழ்த்துக்கள்`,
      greeting_message: item.greeting_message || item.description,
      default_priority: item.default_priority || 90,
      tithi_name: item.tithi_name,
      panchang_details: 'panchang_details' in item ? item.panchang_details : undefined,
      is_gazetted_holiday: item.is_gazetted_holiday,
      is_restricted_holiday: item.is_restricted_holiday,
      source_reference: 'source_reference' in item ? item.source_reference : 'தமிழ்நாடு & கேரளா அரசு / பஞ்சாங்க நாட்காட்டி',
      theme: item.theme || {
        theme_name: 'tn_temple_gold',
        animation_type: 'tn_cultural',
        primary_color: '#DC2626',
        secondary_color: '#FDE047',
        accent_color: '#1A0505',
        badge_text: 'இன்றைய திருவிழா',
        badge_icon: 'sparkles',
        illustration_preset: 'tn_kolam'
      }
    };
  }

  /**
   * Fetch annual festival calendar from DB.
   */
  public getAnnualCalendar(
    year: number,
    state: string = 'ALL',
    category?: string,
    holidayOnly?: boolean
  ): Observable<{ year: number; state: string; total_festivals: number; festivals: CalendarFestivalItem[] }> {
    let url = `${this.baseUrl}/calendar?year=${year}&state=${encodeURIComponent(state)}`;
    if (category && category !== 'ALL') {
      url += `&category=${encodeURIComponent(category)}`;
    }
    if (holidayOnly) {
      url += `&holidayOnly=true`;
    }

    return this.http.get<{ success: boolean; data: any }>(url).pipe(
      map((res: any) => res?.data || res),
      catchError((err) => {
        console.error('[FestivalCalendarService] Calendar error:', err);
        return of({ year, state, total_festivals: 0, festivals: [] });
      })
    );
  }

  /**
   * Fetch TN & KL states registry from API.
   */
  public loadStates(): void {
    this.http.get<{ success: boolean; data: IndianState[] }>(`${this.baseUrl}/states`).pipe(
      catchError(() => of({ success: true, data: this.getTNKLStatesFallback() }))
    ).subscribe((res) => {
      this.availableStates.set(res.data || this.getTNKLStatesFallback());
    });
  }

  private getTNKLStatesFallback(): IndianState[] {
    return [
      { code: 'ALL', name: 'தமிழ்நாடு & கேரளம் (அனைத்தும்)', region: 'தென்னிந்தியா' },
      { code: 'TN', name: 'தமிழ்நாடு பண்பாடு', region: 'தமிழ்நாடு' },
      { code: 'KL', name: 'கேரளப் பண்பாடு', region: 'கேரளம்' }
    ];
  }
}
