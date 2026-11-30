import { Component, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { FestivalDateService } from '../../services/festival-date.service';

@Component({
  selector: 'app-festival-status-bar',
  standalone: true,
  imports: [CommonModule, MatIconModule],
  templateUrl: './festival-status-bar.component.html',
  styleUrl: './festival-status-bar.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class FestivalStatusBarComponent {
  constructor(public dateService: FestivalDateService) {}
}
