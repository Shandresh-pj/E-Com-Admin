import { Component, Input, Output, EventEmitter, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { UpcomingFestivalItem } from '../../models/festival.model';
import { FestivalDateService } from '../../services/festival-date.service';

@Component({
  selector: 'app-upcoming-festivals',
  standalone: true,
  imports: [CommonModule, MatIconModule],
  templateUrl: './upcoming-festivals.component.html',
  styleUrl: './upcoming-festivals.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class UpcomingFestivalsComponent {
  @Input() upcomingList: UpcomingFestivalItem[] = [];
  @Output() viewAllClicked = new EventEmitter<void>();
  @Output() previewFestivalRequested = new EventEmitter<UpcomingFestivalItem>();

  constructor(public dateService: FestivalDateService) {}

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
    try {
      const parts = dateStr.split('-').map(Number);
      const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
      return new Intl.DateTimeFormat('ta-IN', { month: 'short', timeZone: 'Asia/Kolkata' }).format(d);
    } catch {
      return '';
    }
  }

  public getTamilCategoryLabel(category: string): string {
    switch (String(category || '').toUpperCase()) {
      case 'NATIONAL': return 'தேசியத் திருவிழா';
      case 'HINDU': return 'இந்துப் பண்டிகை';
      case 'MUSLIM': return 'இஸ்லாமியப் பெருநாள்';
      case 'CHRISTIAN': return 'கிறிஸ்தவப் பெருவிழா';
      case 'BUDDHIST': return 'பௌத்த நன்னாள்';
      case 'JAIN': return 'சமணத் திருநாள்';
      default: return 'தமிழ்நாடு & கேரளப் பண்பாடு';
    }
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
