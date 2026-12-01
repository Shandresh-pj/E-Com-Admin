import {
  Component,
  OnInit,
  OnChanges,
  SimpleChanges,
  Input,
  Output,
  EventEmitter,
  ChangeDetectionStrategy
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';
import {
  FestivalItem,
  UpcomingFestivalItem,
  CalendarFestivalItem
} from '../../models/festival.model';
import { FestivalCalendarService } from '../../services/festival-calendar.service';
import { FestivalDateService } from '../../services/festival-date.service';
import { FestivalAnimationService } from '../../services/festival-animation.service';
import { I18nService } from '../../services/i18n.service';
import { AppTranslatePipe } from '../../pipes/app-translate.pipe';

@Component({
  selector: 'app-festival-banner',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatIconModule,
    MatMenuModule,
    MatButtonModule,
    MatTooltipModule,
    AppTranslatePipe
  ],
  templateUrl: './festival-banner.component.html',
  styleUrl: './festival-banner.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class FestivalBannerComponent implements OnInit, OnChanges {
  @Input() festival: FestivalItem | null = null;
  @Input() nextFestival: UpcomingFestivalItem | null = null;
  @Input() istDate: string = '';
  @Input() isSuperAdmin?: boolean;

  @Output() replayRequested = new EventEmitter<FestivalItem>();
  @Output() openCalendarRequested = new EventEmitter<void>();

  public formattedDateStr = '';

  public get canManageFestivals(): boolean {
    if (this.isSuperAdmin !== undefined) {
      return this.isSuperAdmin;
    }
    return this.calendarService.isSuperAdmin();
  }

  constructor(
    public calendarService: FestivalCalendarService,
    public dateService: FestivalDateService,
    private animService: FestivalAnimationService,
    public i18n: I18nService
  ) {}

  ngOnInit(): void {
    this.updateFormattedDate();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['istDate'] || changes['festival']) {
      this.updateFormattedDate();
    }
  }

  private updateFormattedDate(): void {
    const target = this.istDate || this.dateService.getNowISTDateString();
    this.formattedDateStr = this.dateService.formatBannerDate(target);
  }

  public replayAnimation(): void {
    if (this.festival) {
      this.replayRequested.emit(this.festival);
      this.animService.playAnimation(this.festival, this.istDate, true);
    }
  }

  public openCalendar(): void {
    this.openCalendarRequested.emit();
  }

  public selectState(stateCode: string): void {
    this.calendarService.setSelectedState(stateCode);
  }

  public selectDemoDate(dateStr: string | null): void {
    this.calendarService.setDateOverride(dateStr);
  }

  public previewCalendarFestival(item: CalendarFestivalItem): void {
    if (this.canManageFestivals) {
      this.calendarService.setDateOverride(item.gregorian_date);
    }
    this.animService.playAnimation(
      this.calendarService.toFestivalItem(item),
      item.gregorian_date,
      true
    );
  }

  public previewNextFestival(): void {
    if (!this.nextFestival) return;
    if (this.canManageFestivals) {
      this.calendarService.setDateOverride(this.nextFestival.gregorian_date);
    }
    this.animService.playAnimation(
      this.calendarService.toFestivalItem(this.nextFestival),
      this.nextFestival.gregorian_date,
      true
    );
  }

  public getSelectedStateName(): string {
    return this.calendarService.getSelectedStateLabel();
  }
}
