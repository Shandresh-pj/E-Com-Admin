import {
  Component,
  OnInit,
  OnDestroy,
  ElementRef,
  ViewChild,
  NgZone,
  Input,
  Output,
  EventEmitter,
  ChangeDetectionStrategy,
  HostListener
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { FestivalItem } from '../../models/festival.model';
import { FestivalAnimationService } from '../../services/festival-animation.service';
import { FestivalCalendarService } from '../../services/festival-calendar.service';
import { I18nService } from '../../services/i18n.service';
import { AppTranslatePipe } from '../../pipes/app-translate.pipe';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  decay: number;
  rotation: number;
  vRot: number;
  type: 'circle' | 'sparkle' | 'petal' | 'snow' | 'tricolor' | 'firework_star' | 'ember';
  swayPhase?: number;
  swaySpeed?: number;
  gravity?: number;
}

@Component({
  selector: 'app-festival-animation',
  standalone: true,
  imports: [CommonModule, MatIconModule, AppTranslatePipe],
  templateUrl: './festival-animation.component.html',
  styleUrl: './festival-animation.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class FestivalAnimationComponent implements OnInit, OnDestroy {
  @Input() festival: FestivalItem | null = null;
  @Output() animationFinished = new EventEmitter<void>();

  @ViewChild('particleCanvas', { static: true })
  canvasRef!: ElementRef<HTMLCanvasElement>;

  private ctx: CanvasRenderingContext2D | null = null;
  private animFrameId: number | null = null;
  private particles: Particle[] = [];
  private isDestroyed = false;
  private lastFireworkTime = 0;

  constructor(
    public animService: FestivalAnimationService,
    public calendarService: FestivalCalendarService,
    public i18n: I18nService,
    private ngZone: NgZone
  ) {}

  ngOnInit(): void {
    this.initCanvas();
    this.startParticleEngine();
  }

  ngOnDestroy(): void {
    this.isDestroyed = true;
    if (this.animFrameId) {
      cancelAnimationFrame(this.animFrameId);
    }
  }

  @HostListener('window:resize')
  onResize(): void {
    if (this.canvasRef?.nativeElement) {
      const c = this.canvasRef.nativeElement;
      c.width = window.innerWidth;
      c.height = window.innerHeight;
    }
  }

  public skip(): void {
    this.animService.completeAnimation();
    this.animationFinished.emit();
  }

  public toggleMute(): void {
    this.animService.toggleMute();
  }

  public getCategoryLabel(cat?: string): string {
    const code = String(cat || '').toUpperCase();
    const valid = ['NATIONAL', 'HINDU', 'MUSLIM', 'CHRISTIAN', 'BUDDHIST', 'JAIN', 'REGIONAL'];
    const key = valid.includes(code) ? `festival.cat.${code}` : 'festival.cat.REGIONAL';
    return this.i18n.translate(key);
  }

  private initCanvas(): void {
    const canvas = this.canvasRef.nativeElement;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    this.ctx = canvas.getContext('2d');
  }

  private startParticleEngine(): void {
    const animType = this.festival?.theme?.animation_type || 'diya_fireworks';

    this.ngZone.runOutsideAngular(() => {
      const loop = () => {
        if (this.isDestroyed) return;

        this.updateAndDrawParticles(animType);
        this.animFrameId = requestAnimationFrame(loop);
      };
      this.animFrameId = requestAnimationFrame(loop);
    });
  }

  private updateAndDrawParticles(animType: string): void {
    if (!this.ctx) return;
    const canvas = this.canvasRef.nativeElement;
    const ctx = this.ctx;
    const now = Date.now();

    // Clear frame
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Dynamic firework burst triggers every 1.6s for celebration themes
    if (now - this.lastFireworkTime > 1600 &&
        (animType.includes('diya') || animType.includes('thai') || animType.includes('tn_') || animType.includes('republic') || animType.includes('national'))) {
      this.triggerFireworkBurst(
        Math.random() * canvas.width * 0.8 + canvas.width * 0.1,
        Math.random() * canvas.height * 0.45 + canvas.height * 0.08
      );
      this.lastFireworkTime = now;
    }

    // Spawn ambient particles
    if (this.particles.length < 140) {
      this.spawnParticles(animType, canvas.width, canvas.height);
    }

    // Update and draw particles with physics
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];

      // Physical motion
      if (p.swayPhase !== undefined && p.swaySpeed !== undefined) {
        p.swayPhase += p.swaySpeed;
        p.x += Math.sin(p.swayPhase) * 0.9 + p.vx;
      } else {
        p.x += p.vx;
      }

      if (p.gravity) {
        p.vy += p.gravity;
        p.vx *= 0.985;
        p.vy *= 0.985;
      }
      p.y += p.vy;

      p.alpha -= p.decay;
      p.rotation += p.vRot;

      // Bounds and decay check
      if (p.alpha <= 0 || p.y < -60 || p.y > canvas.height + 60 || p.x < -60 || p.x > canvas.width + 60) {
        this.particles.splice(i, 1);
        continue;
      }

      ctx.save();
      ctx.globalAlpha = Math.max(p.alpha, 0);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);

      if (p.type === 'circle') {
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 8;
        ctx.fill();
      } else if (p.type === 'ember') {
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 12;
        ctx.fill();
      } else if (p.type === 'sparkle') {
        const s = p.size;
        ctx.beginPath();
        ctx.moveTo(0, -s * 2);
        ctx.lineTo(s * 0.4, -s * 0.4);
        ctx.lineTo(s * 2, 0);
        ctx.lineTo(s * 0.4, s * 0.4);
        ctx.lineTo(0, s * 2);
        ctx.lineTo(-s * 0.4, s * 0.4);
        ctx.lineTo(-s * 2, 0);
        ctx.lineTo(-s * 0.4, -s * 0.4);
        ctx.closePath();
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 10;
        ctx.fill();
      } else if (p.type === 'firework_star') {
        const s = p.size * (0.8 + 0.4 * Math.sin(now * 0.015 + p.x));
        ctx.beginPath();
        ctx.arc(0, 0, s, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 14;
        ctx.fill();
      } else if (p.type === 'petal') {
        // 3D tumbling floral petal
        const rx = p.size * 1.6;
        const ry = Math.max(Math.abs(Math.cos(p.rotation)) * p.size, 1.2);
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 4;
        ctx.fill();
      } else if (p.type === 'snow') {
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.shadowColor = '#FFFFFF';
        ctx.shadowBlur = 4;
        ctx.fill();
      } else if (p.type === 'tricolor') {
        const w = p.size * 2.2;
        const h = Math.max(Math.abs(Math.cos(p.rotation)) * p.size, 2);
        ctx.fillStyle = p.color;
        ctx.fillRect(-w / 2, -h / 2, w, h);
      }

      ctx.restore();
    }
  }

  private triggerFireworkBurst(originX: number, originY: number): void {
    const burstColors = ['#FDE047', '#F59E0B', '#EF4444', '#38BDF8', '#10B981', '#FFFFFF'];
    const sparkCount = 28 + Math.floor(Math.random() * 12);
    const chosenColor = burstColors[Math.floor(Math.random() * burstColors.length)];

    for (let i = 0; i < sparkCount; i++) {
      const angle = (Math.PI * 2 / sparkCount) * i + (Math.random() - 0.5) * 0.2;
      const speed = Math.random() * 4.5 + 1.8;
      this.particles.push({
        x: originX,
        y: originY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: Math.random() * 2.8 + 1.6,
        color: Math.random() > 0.3 ? chosenColor : '#FFFFFF',
        alpha: 1.0,
        decay: Math.random() * 0.015 + 0.012,
        rotation: Math.random() * Math.PI,
        vRot: (Math.random() - 0.5) * 0.1,
        type: 'firework_star',
        gravity: 0.045
      });
    }
  }

  private spawnParticles(type: string, w: number, h: number): void {
    const primary = this.festival?.theme?.primary_color || '#FFD700';
    const secondary = this.festival?.theme?.secondary_color || '#F59E0B';

    if (type === 'diya_fireworks' || type === 'karthigai_lamp') {
      // Golden floating sparklers & rising sacred embers
      const isRising = Math.random() > 0.4;
      this.particles.push({
        x: Math.random() * w,
        y: isRising ? h + 10 : Math.random() * h * 0.6,
        vx: (Math.random() - 0.5) * 1.4,
        vy: isRising ? -(Math.random() * 2.2 + 1.0) : Math.random() * 1.5 - 0.75,
        size: Math.random() * 3.2 + 1.5,
        color: Math.random() > 0.4 ? primary : secondary,
        alpha: 0.95,
        decay: 0.0035,
        rotation: Math.random() * Math.PI,
        vRot: (Math.random() - 0.5) * 0.05,
        type: Math.random() > 0.5 ? 'sparkle' : 'ember'
      });
    } else if (type === 'pongal_pot') {
      // Auspicious Marigold Petals & Golden Sun Grains
      const pongalColors = ['#FDE047', '#F59E0B', '#FFFFFF', '#16A34A', '#FBBF24'];
      this.particles.push({
        x: Math.random() * w,
        y: -10,
        vx: (Math.random() - 0.5) * 1.5,
        vy: Math.random() * 1.8 + 1.0,
        size: Math.random() * 4.5 + 2.5,
        color: pongalColors[Math.floor(Math.random() * pongalColors.length)],
        alpha: 0.92,
        decay: 0.0035,
        rotation: Math.random() * Math.PI,
        vRot: (Math.random() - 0.5) * 0.06,
        type: 'petal',
        swayPhase: Math.random() * Math.PI * 2,
        swaySpeed: 0.035 + Math.random() * 0.025
      });
    } else if (type === 'republic_chakra' || type === 'independence_flag') {
      // Saffron, White, Green tricolor silk confetti
      const tricolors = ['#FF9933', '#FFFFFF', '#138808'];
      const chosenColor = tricolors[Math.floor(Math.random() * tricolors.length)];
      this.particles.push({
        x: Math.random() * w,
        y: -10,
        vx: (Math.random() - 0.5) * 2,
        vy: Math.random() * 2.2 + 1.2,
        size: Math.random() * 4 + 2,
        color: chosenColor,
        alpha: 0.95,
        decay: 0.004,
        rotation: Math.random() * Math.PI,
        vRot: (Math.random() - 0.5) * 0.08,
        type: 'tricolor',
        swayPhase: Math.random() * Math.PI * 2,
        swaySpeed: 0.04
      });
    } else if (type === 'holi_colors') {
      // Holi vibrant color powder blooms
      const holiColors = ['#EC4899', '#8B5CF6', '#06B6D4', '#FACC15', '#10B981'];
      this.particles.push({
        x: w * 0.5 + (Math.random() - 0.5) * 220,
        y: h * 0.5 + (Math.random() - 0.5) * 220,
        vx: (Math.random() - 0.5) * 4.5,
        vy: (Math.random() - 0.5) * 4.5,
        size: Math.random() * 5 + 3,
        color: holiColors[Math.floor(Math.random() * holiColors.length)],
        alpha: 0.88,
        decay: 0.009,
        rotation: Math.random() * Math.PI,
        vRot: (Math.random() - 0.5) * 0.06,
        type: 'circle'
      });
    } else if (type === 'snow_tree') {
      // Gentle snowfall
      this.particles.push({
        x: Math.random() * w,
        y: -10,
        vx: Math.sin(Date.now() / 1000) * 0.5 + (Math.random() - 0.5) * 0.8,
        vy: Math.random() * 1.5 + 0.8,
        size: Math.random() * 3 + 1,
        color: '#FFFFFF',
        alpha: 0.8,
        decay: 0.002,
        rotation: 0,
        vRot: 0,
        type: 'snow'
      });
    } else if (type === 'pookalam_boat' || type === 'kl_cultural' || type === 'attukal') {
      // Kerala floral petals (Thumba, Marigold, Rose)
      const petalColors = ['#FACC15', '#16A34A', '#F97316', '#FFFFFF', '#DC2626'];
      this.particles.push({
        x: Math.random() * w,
        y: -10,
        vx: (Math.random() - 0.5) * 1.8,
        vy: Math.random() * 2 + 1,
        size: Math.random() * 5 + 3,
        color: petalColors[Math.floor(Math.random() * petalColors.length)],
        alpha: 0.9,
        decay: 0.0035,
        rotation: Math.random() * Math.PI,
        vRot: (Math.random() - 0.5) * 0.05,
        type: 'petal',
        swayPhase: Math.random() * Math.PI * 2,
        swaySpeed: 0.038
      });
    } else if (type === 'tn_cultural' || type === 'thai_poosam') {
      // Tamil Nadu sacred temple gold embers, jasmine & marigold petals
      const isPetal = Math.random() > 0.45;
      if (isPetal) {
        const tnPetals = ['#FEF08A', '#F59E0B', '#DC2626', '#FFFFFF'];
        this.particles.push({
          x: Math.random() * w,
          y: -10,
          vx: (Math.random() - 0.5) * 1.5,
          vy: Math.random() * 1.9 + 1.1,
          size: Math.random() * 4.5 + 2.5,
          color: tnPetals[Math.floor(Math.random() * tnPetals.length)],
          alpha: 0.92,
          decay: 0.0035,
          rotation: Math.random() * Math.PI,
          vRot: (Math.random() - 0.5) * 0.05,
          type: 'petal',
          swayPhase: Math.random() * Math.PI * 2,
          swaySpeed: 0.035
        });
      } else {
        const tnEmbers = ['#FDE047', '#F59E0B', '#EF4444', '#FB923C'];
        this.particles.push({
          x: Math.random() * w,
          y: h + 10,
          vx: (Math.random() - 0.5) * 1.5,
          vy: -(Math.random() * 2.4 + 1.1),
          size: Math.random() * 3.5 + 1.5,
          color: tnEmbers[Math.floor(Math.random() * tnEmbers.length)],
          alpha: 0.95,
          decay: 0.0032,
          rotation: Math.random() * Math.PI,
          vRot: (Math.random() - 0.5) * 0.05,
          type: 'sparkle'
        });
      }
    } else {
      // Default festive ambient aura
      this.particles.push({
        x: Math.random() * w,
        y: h + 10,
        vx: (Math.random() - 0.5) * 1,
        vy: -(Math.random() * 2 + 0.8),
        size: Math.random() * 3 + 1,
        color: primary,
        alpha: 0.8,
        decay: 0.004,
        rotation: 0,
        vRot: 0,
        type: 'circle'
      });
    }
  }
}