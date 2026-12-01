import { Component, OnInit, ChangeDetectionStrategy, signal, Inject, Optional } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTooltipModule } from '@angular/material/tooltip';
import { FestivalCalendarService } from '../../services/festival-calendar.service';
import { FestivalDateService } from '../../services/festival-date.service';
import { FestivalAnimationService } from '../../services/festival-animation.service';
import { AuthService } from '../../Securities/Services/auth.service';
import { CalendarFestivalItem } from '../../models/festival.model';
import { I18nService } from '../../services/i18n.service';
import { AppTranslatePipe } from '../../pipes/app-translate.pipe';

@Component({
  selector: 'app-festival-calendar-dialog',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatDialogModule,
    MatIconModule,
    MatButtonModule,
    MatSlideToggleModule,
    MatTooltipModule,
    AppTranslatePipe
  ],
  templateUrl: './festival-calendar-dialog.component.html',
  styleUrl: './festival-calendar-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class FestivalCalendarDialogComponent implements OnInit {
  public selectedYear = signal<number>(2026);
  public selectedState = signal<string>('TN');
  public selectedCategory = signal<string>('ALL');
  public holidayOnly = signal<boolean>(false);
  public searchQuery = signal<string>('');

  public festivalsList = signal<CalendarFestivalItem[]>([]);
  public filteredFestivals = signal<CalendarFestivalItem[]>([]);
  public isLoading = signal<boolean>(false);

  // SuperAdmin Quick Edit Drawer State
  public editingFestival = signal<CalendarFestivalItem | null>(null);
  public editFormTitle = signal<string>('');
  public editFormMessage = signal<string>('');
  public editFormSignificance = signal<string>('');
  public editFormHoliday = signal<boolean>(false);
  public isSaving = signal<boolean>(false);
  public saveNotice = signal<{ type: 'success' | 'error'; message: string } | null>(null);

  public readonly CATEGORY_CODES = [
    'ALL',
    'NATIONAL',
    'REGIONAL',
    'HINDU',
    'MUSLIM',
    'CHRISTIAN',
    'BUDDHIST',
    'JAIN'
  ];

  public readonly YEARS = [2025, 2026, 2027, 2028];

  public get isSuperAdmin(): boolean {
    if (this.dialogData && this.dialogData.isSuperAdmin !== undefined) {
      return this.dialogData.isSuperAdmin;
    }
    return this.auth.isSuperAdmin();
  }

  constructor(
    public calendarService: FestivalCalendarService,
    public dateService: FestivalDateService,
    private animService: FestivalAnimationService,
    public auth: AuthService,
    public i18n: I18nService,
    private dialogRef: MatDialogRef<FestivalCalendarDialogComponent>,
    @Optional() @Inject(MAT_DIALOG_DATA) public dialogData?: { isSuperAdmin?: boolean }
  ) {}

  ngOnInit(): void {
    const currentYear = parseInt(this.dateService.getNowISTDateString().slice(0, 4), 10);
    if (this.YEARS.includes(currentYear)) {
      this.selectedYear.set(currentYear);
    }
    this.selectedState.set('TN');
    this.fetchCalendar();
  }

  public close(): void {
    this.dialogRef.close();
  }

  /**
   * SuperAdmin Only: Override system active date to festival date & launch celebration
   */
  public setOverrideAndPlay(fest: CalendarFestivalItem): void {
    if (!this.isSuperAdmin) return;
    this.calendarService.setDateOverride(fest.gregorian_date);
    this.animService.playAnimation(
      this.calendarService.toFestivalItem(fest),
      fest.gregorian_date,
      true
    );
    this.dialogRef.close();
  }

  /**
   * Available to ALL roles: View festival animation & wish (Ceremonial sound + animation)
   */
  public viewFestivalWish(fest: CalendarFestivalItem): void {
    this.animService.playAnimation(
      this.calendarService.toFestivalItem(fest),
      fest.gregorian_date,
      true
    );
    this.dialogRef.close();
  }

  /**
   * SuperAdmin Only: Open Quick Edit Drawer for Festival
   */
  public openEditFestival(fest: CalendarFestivalItem, event?: MouseEvent): void {
    if (event) event.stopPropagation();
    if (!this.isSuperAdmin) return;
    this.editingFestival.set(fest);
    this.editFormTitle.set(this.calendarService.getLocalizedGreetingTitle(fest));
    this.editFormMessage.set(this.calendarService.getLocalizedMessage(fest));
    this.editFormSignificance.set(fest.significance || '');
    this.editFormHoliday.set(Boolean(fest.is_gazetted_holiday));
    this.saveNotice.set(null);
  }

  public closeEditModal(): void {
    this.editingFestival.set(null);
    this.saveNotice.set(null);
  }

  public saveFestivalEdit(): void {
    const fest = this.editingFestival();
    if (!fest || !this.isSuperAdmin) return;

    this.isSaving.set(true);
    this.saveNotice.set(null);

    const payload = {
      slug: fest.slug,
      name: fest.name,
      greeting_title: this.editFormTitle().trim() || fest.greeting_title,
      greeting_message: this.editFormMessage().trim() || fest.greeting_message,
      significance: this.editFormSignificance().trim() || fest.significance,
      occurrences: [
        {
          calendar_year: fest.calendar_year,
          gregorian_date: fest.gregorian_date,
          tithi_name: fest.tithi_name,
          is_gazetted_holiday: this.editFormHoliday(),
          is_restricted_holiday: fest.is_restricted_holiday,
          regional_holiday_states: ['TN']
        }
      ]
    };

    this.calendarService.updateFestival(payload).subscribe({
      next: (res) => {
        this.isSaving.set(false);
        if (res?.success) {
          this.saveNotice.set({
            type: 'success',
            message: this.i18n.translate('festival.save_success')
          });
          this.fetchCalendar();
          setTimeout(() => {
            this.closeEditModal();
          }, 1200);
        } else {
          this.saveNotice.set({
            type: 'error',
            message: res?.message || this.i18n.translate('festival.save_error')
          });
        }
      },
      error: () => {
        this.isSaving.set(false);
        this.saveNotice.set({
          type: 'error',
          message: this.i18n.translate('festival.save_failed')
        });
      }
    });
  }

  public getCategoryLabel(cat: string): string {
    const code = String(cat || '').toUpperCase();
    const key = this.CATEGORY_CODES.includes(code) ? `festival.cat.${code}` : 'festival.cat.REGIONAL';
    return this.i18n.translate(key);
  }

  public setYear(year: number): void {
    this.selectedYear.set(year);
    this.fetchCalendar();
  }

  public setCategory(cat: string): void {
    this.selectedCategory.set(cat);
    this.applyLocalFilters();
  }

  public toggleHolidayOnly(): void {
    this.holidayOnly.update(h => !h);
    this.applyLocalFilters();
  }

  public onSearchInput(query: string): void {
    this.searchQuery.set(query);
    this.applyLocalFilters();
  }

  public fetchCalendar(): void {
    this.isLoading.set(true);
    const yr = this.selectedYear();

    this.calendarService.getAnnualCalendar(yr, 'TN').subscribe((res: any) => {
      const list = (res.data?.festivals || res.festivals || []).filter(
        (f: CalendarFestivalItem) => !this.calendarService.isKeralaOnlyFestival(f)
      );
      this.festivalsList.set(list);
      this.applyLocalFilters();
      this.isLoading.set(false);
    });
  }

  private applyLocalFilters(): void {
    const query = this.searchQuery().toLowerCase().trim();
    const cat = this.selectedCategory();
    const holiday = this.holidayOnly();

    const filtered = this.festivalsList().filter(f => {
      if (cat !== 'ALL' && f.category !== cat) return false;
      if (holiday && !f.is_gazetted_holiday && !f.is_restricted_holiday) return false;

      if (query) {
        const matchesName = f.name.toLowerCase().includes(query);
        const matchesLocalized = this.calendarService.getLocalizedName(f).toLowerCase().includes(query);
        const matchesNative = f.native_name?.toLowerCase().includes(query);
        const matchesTithi = f.tithi_name?.toLowerCase().includes(query);
        const matchesDate = f.gregorian_date.includes(query);
        if (!matchesName && !matchesLocalized && !matchesNative && !matchesTithi && !matchesDate) return false;
      }

      return true;
    });

    this.filteredFestivals.set(filtered);
  }
}
