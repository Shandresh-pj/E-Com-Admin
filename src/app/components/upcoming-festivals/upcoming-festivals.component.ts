import { Component, Input, Output, EventEmitter, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { UpcomingFestivalItem } from '../../models/festival.model';
import { FestivalDateService } from '../../services/festival-date.service';
import { FestivalCalendarService } from '../../services/festival-calendar.service';
import { I18nService } from '../../services/i18n.service';
import { AppTranslatePipe } from '../../pipes/app-translate.pipe';

@Component({
  selector: 'app-upcoming-festivals',
  standalone: true,
  imports: [CommonModule, MatIconModule, AppTranslatePipe],
  templateUrl: './upcoming-festivals.component.html',
  styleUrl: './upcoming-festivals.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class UpcomingFestivalsComponent {
  @Input() upcomingList: UpcomingFestivalItem[] = [];
  @Output() viewAllClicked = new EventEmitter<void>();
  @Output() previewFestivalRequested = new EventEmitter<UpcomingFestivalItem>();

  constructor(
    public dateService: FestivalDateService,
    public calendarService: FestivalCalendarService,
    public i18n: I18nService
  ) {}

  public onViewAll(): void {
    this.viewAllClicked.emit();
  }

  public onPreviewFestival(fest: UpcomingFestivalItem): void {
    this.previewFestivalRequested.emit(fest);
  }

  public getDayNumber(dateStr: string): string {
    try {
      const parts = dateStr.split('-');
      return parts[2] || '';
    } catch {
      return '';
    }
  }

  public getMonthShort(dateStr: string): string {
    return this.dateService.formatMonthShort(dateStr);
  }

  public getCategoryLabel(category: string): string {
    const code = String(category || '').toUpperCase();
    const valid = ['NATIONAL', 'HINDU', 'MUSLIM', 'CHRISTIAN', 'BUDDHIST', 'JAIN', 'REGIONAL'];
    const key = valid.includes(code) ? `festival.cat.${code}` : 'festival.cat.REGIONAL';
    return this.i18n.translate(key);
  }

  public getFestivalIcon(category: string): string {
    switch (category) {
      case 'NATIONAL': return 'flag';
      case 'HINDU': return 'celebration';
      case 'MUSLIM': return 'nightlight';
      case 'CHRISTIAN': return 'church';
      case 'SIKH': return 'wb_sunny';
      case 'BUDDHIST': return 'spa';
      case 'JAIN': return 'favorite';
      default: return 'event';
    }
  }
}
