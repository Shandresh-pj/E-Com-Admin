import { Injectable, signal, NgZone, OnDestroy, ApplicationRef } from '@angular/core';
import { FestivalItem } from '../models/festival.model';

@Injectable({
  providedIn: 'root'
})
export class FestivalAnimationService implements OnDestroy {
  public static readonly DURATION_SECONDS = 9; // 8-10 seconds cinematic duration

  // Signals
  public isAnimationActive = signal<boolean>(false);
  public currentPlayingFestival = signal<FestivalItem | null>(null);
  public secondsRemaining = signal<number>(FestivalAnimationService.DURATION_SECONDS);
  public isMuted = signal<boolean>(true); // Default muted to ensure user comfort

  private countdownTimer: any = null;
  private audioCtx: AudioContext | null = null;

  constructor(private ngZone: NgZone, private appRef: ApplicationRef) {}

  ngOnDestroy(): void {
    this.stopAnimation();
  }

  /**
   * Checks if user prefers reduced motion (accessibility).
   */
  public prefersReducedMotion(): boolean {
    if (typeof window === 'undefined') return false;
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  /**
   * Evaluates whether introductory animation should automatically play for the festival today.
   */
  public shouldAutoPlayIntro(festival: FestivalItem, istDate: string): boolean {
    if (!festival || this.prefersReducedMotion()) return false;

    const storageKey = `svk_fest_intro_seen_${istDate}_${festival.slug}`;
    const alreadySeen = sessionStorage.getItem(storageKey);
    return alreadySeen !== 'true';
  }

  /**
   * Start the cinematic 8-10 second festival animation.
   */
  public playAnimation(festival: FestivalItem, istDate: string, isManualReplay: boolean = false): void {
    this.stopAnimation();

    this.currentPlayingFestival.set(festival);
    this.secondsRemaining.set(FestivalAnimationService.DURATION_SECONDS);
    this.isAnimationActive.set(true);
    try { this.appRef.tick(); } catch {}

    // Mark as seen in session storage
    if (istDate && festival.slug) {
      sessionStorage.setItem(`svk_fest_intro_seen_${istDate}_${festival.slug}`, 'true');
    }

    // If user explicitly pressed "கொண்டாடுங்கள்" / Celebrate or Preview, unmute to deliver the festive sound experience
    if (isManualReplay) {
      this.isMuted.set(false);
    }

    // Play rich ceremonial acoustic soundscape if unmuted
    if (!this.isMuted()) {
      this.playCeremonialSound(festival);
    }

    // Start 1-second countdown
    this.ngZone.runOutsideAngular(() => {
      this.countdownTimer = setInterval(() => {
        this.ngZone.run(() => {
          const remaining = this.secondsRemaining() - 1;
          this.secondsRemaining.set(remaining);

          if (remaining <= 0) {
            this.completeAnimation();
          }
        });
      }, 1000);
    });
  }

  /**
   * User pressed "Skip" or timer expired.
   */
  public completeAnimation(): void {
    this.stopAnimation();
  }

  /**
   * Aborts active animation immediately (e.g. on navigation or logout).
   */
  public stopAnimation(): void {
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
      this.countdownTimer = null;
    }
    if (this.audioCtx && this.audioCtx.state === 'running') {
      try {
        this.audioCtx.close();
        this.audioCtx = null;
      } catch {}
    }
    this.isAnimationActive.set(false);
    this.currentPlayingFestival.set(null);
    try { this.appRef.tick(); } catch {}
  }

  public dismissAnimation(): void {
    this.stopAnimation();
  }

  public toggleMute(): void {
    this.isMuted.update(m => !m);
    if (!this.isMuted() && this.isAnimationActive() && this.currentPlayingFestival()) {
      this.playCeremonialSound(this.currentPlayingFestival()!);
    }
  }

  /**
   * Synthesize rich, authentic ceremonial Indian festival acoustics using Web Audio API:
   * 1. Temple Bell (கோயில் மணி ஒலி) — resonant metallic harmonic overtones
   * 2. Divine Shankh (சங்கு முழக்கம்) — ethereal crescendo swell
   * 3. Mohanam / Kalyani Raga Chimes (மங்கள நாதம்) — cascading pentatonic arpeggio
   * 4. Festive Drum / Chenda Melam (மங்கல முரசு) — warm acoustic drum resonance
   * 5. Sparkler / Fireworks (வானவேடிக்கை ஒலி) — celebratory fizz and crackle
   */
  public playCeremonialSound(festival: FestivalItem): void {
    try {
      if (typeof window === 'undefined') return;
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;

      if (!this.audioCtx || this.audioCtx.state === 'closed') {
        this.audioCtx = new AudioCtx();
      }

      const ctx = this.audioCtx;
      if (ctx.state === 'suspended') {
        ctx.resume();
      }

      const animType = festival.theme?.animation_type || '';
      const cat = (festival.category || '').toUpperCase();
      const now = ctx.currentTime;

      // 1. Temple Bell + Nadaswaram + Thavil for Hindu, TN & KL cultural festivals
      if (cat === 'HINDU' || cat === 'REGIONAL' || animType.includes('diya') || animType.includes('pongal') || animType.includes('tn_') || animType.includes('kl_') || animType.includes('thai_') || animType.includes('karthigai')) {
        this.synthTempleBell(ctx, now + 0.05, 523.25); // C5 temple bell strike 1
        this.synthTempleBell(ctx, now + 0.85, 659.25); // E5 secondary bell strike
        this.synthTempleBell(ctx, now + 1.65, 783.99); // G5 tertiary bell strike
        this.synthSacredConch(ctx, now + 0.25);         // Sacred Conch (சங்கு) swell
        this.synthNadaswaramLead(ctx, now + 1.2);       // Majestic Nadaswaram Mangala Isai (நாதஸ்வரம்)
        this.synthThavilRhythm(ctx, now + 0.2);         // Auspicious Thavil & Chenda Melam (தவில் & செண்டா)
        this.synthMohanamChimes(ctx, now + 3.2);       // Cascading golden chimes
        this.synthSparklerCrackles(ctx, now + 2.0, 4.0); // Festive sparkles
      }
      // 2. National / Patriotic Celebration (Independence / Republic)
      else if (cat === 'NATIONAL' || animType.includes('republic') || animType.includes('independence')) {
        this.synthBrassFanfare(ctx, now + 0.1);
        this.synthMohanamChimes(ctx, now + 1.5, true);
        this.synthSparklerCrackles(ctx, now + 2.5, 3.5);
      }
      // 3. Eid / Islamic Sacred Nights
      else if (cat === 'MUSLIM' || animType.includes('crescent')) {
        this.synthAmbientSitarDrone(ctx, now + 0.1, 293.66); // D4 drone
        this.synthMohanamChimes(ctx, now + 0.8, false);
      }
      // 4. Christmas / New Year
      else if (cat === 'CHRISTIAN' || animType.includes('snow')) {
        this.synthChurchBell(ctx, now + 0.1, 440);
        this.synthMohanamChimes(ctx, now + 0.6, true);
        this.synthSparklerCrackles(ctx, now + 2.2, 3.0);
      }
      // Default: Grand Universal Indian Festive Soundscape
      else {
        this.synthTempleBell(ctx, now + 0.05, 587.33); // D5
        this.synthMohanamChimes(ctx, now + 0.5);
        this.synthSparklerCrackles(ctx, now + 1.8, 4.0);
      }

    } catch (err) {
      console.warn('[FestivalAnimationService] Audio context error:', err);
    }
  }

  /**
   * Authentic Temple Brass Bell Synthesis using multi-partial inharmonic physical modeling
   */
  private synthTempleBell(ctx: AudioContext, startTime: number, fundamentalFreq: number): void {
    // True bell partial ratios: Hum, Fundamental, Tierce, Quint, Nominal
    const partials = [
      { ratio: 0.5,  gain: 0.15, decay: 4.5 },
      { ratio: 1.0,  gain: 0.35, decay: 3.8 },
      { ratio: 1.2,  gain: 0.22, decay: 3.2 },
      { ratio: 1.5,  gain: 0.18, decay: 2.6 },
      { ratio: 2.0,  gain: 0.14, decay: 2.0 },
      { ratio: 2.76, gain: 0.10, decay: 1.4 },
      { ratio: 4.07, gain: 0.06, decay: 0.8 }
    ];

    partials.forEach(p => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(fundamentalFreq * p.ratio, startTime);

      // Instant strike attack, long reverberant exponential decay
      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.exponentialRampToValueAtTime(p.gain, startTime + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.00001, startTime + p.decay);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(startTime);
      osc.stop(startTime + p.decay + 0.1);
    });
  }

  /**
   * Sacred Conch / Shankh horn swell with natural acoustic vibrato
   */
  private synthSacredConch(ctx: AudioContext, startTime: number): void {
    const osc = ctx.createOscillator();
    const vibrato = ctx.createOscillator();
    const vibratoGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(320, startTime);
    osc.frequency.exponentialRampToValueAtTime(460, startTime + 1.2);
    osc.frequency.exponentialRampToValueAtTime(440, startTime + 2.8);

    // Subtle 5.5Hz conch vibrato
    vibrato.frequency.setValueAtTime(5.5, startTime);
    vibratoGain.gain.setValueAtTime(6, startTime);
    vibrato.connect(osc.frequency);

    // Warm vocal bandpass filter modeling human breath & shell cavity
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(520, startTime);
    filter.Q.setValueAtTime(4.0, startTime);

    // Dynamic swell envelope
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(0.08, startTime + 1.0);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 3.2);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    vibrato.start(startTime);
    osc.start(startTime);
    vibrato.stop(startTime + 3.3);
    osc.stop(startTime + 3.3);
  }

  /**
   * Cascading Mohanam / Bhoopali Raga Chimes (Sa, Ri, Ga, Pa, Dha, Sa')
   */
  private synthMohanamChimes(ctx: AudioContext, startTime: number, isNational: boolean = false): void {
    const root = isNational ? 440 : 261.63; // A4 vs C4
    // Raga Mohanam pentatonic scale ratios
    const scale = [1, 9/8, 5/4, 3/2, 5/3, 2, 9/4, 5/2];

    scale.forEach((ratio, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const noteTime = startTime + (idx * 0.14);

      osc.type = 'sine';
      osc.frequency.setValueAtTime(root * ratio, noteTime);

      gain.gain.setValueAtTime(0.0001, noteTime);
      gain.gain.exponentialRampToValueAtTime(0.06, noteTime + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, noteTime + 2.0);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(noteTime);
      osc.stop(noteTime + 2.1);
    });
  }

  /**
   * Authentic South Indian Nadaswaram (நாதஸ்வர மங்கல இசை) in Raga Mohanam
   * Mohanam swaras: Sa (C5: 523.25), Ri (D5: 587.33), Ga (E5: 659.25), Pa (G5: 783.99), Dha (A5: 880.00), Sa' (C6: 1046.50)
   */
  private synthNadaswaramLead(ctx: AudioContext, startTime: number): void {
    const melody = [
      { note: 523.25, dur: 0.35, delay: 0.00 },
      { note: 587.33, dur: 0.30, delay: 0.36 },
      { note: 659.25, dur: 0.45, delay: 0.68 },
      { note: 783.99, dur: 0.40, delay: 1.15 },
      { note: 880.00, dur: 0.50, delay: 1.58 },
      { note: 783.99, dur: 0.30, delay: 2.10 },
      { note: 659.25, dur: 0.35, delay: 2.42 },
      { note: 587.33, dur: 0.35, delay: 2.80 },
      { note: 523.25, dur: 0.80, delay: 3.18 }
    ];

    melody.forEach(m => {
      const t = startTime + m.delay;
      const osc = ctx.createOscillator();
      const oscSub = ctx.createOscillator();
      const vibrato = ctx.createOscillator();
      const vibratoGain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(m.note, t);
      osc.frequency.exponentialRampToValueAtTime(m.note * 1.015, t + m.dur * 0.4);
      osc.frequency.exponentialRampToValueAtTime(m.note, t + m.dur);

      oscSub.type = 'triangle';
      oscSub.frequency.setValueAtTime(m.note * 0.5, t);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1450, t);
      filter.Q.setValueAtTime(3.8, t);

      vibrato.frequency.setValueAtTime(5.8, t);
      vibratoGain.gain.setValueAtTime(7.5, t);
      vibrato.connect(osc.frequency);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.09, t + 0.04);
      gain.gain.setValueAtTime(0.08, t + m.dur - 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + m.dur + 0.06);

      osc.connect(filter);
      oscSub.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      vibrato.start(t);
      osc.start(t);
      oscSub.start(t);
      vibrato.stop(t + m.dur + 0.1);
      osc.stop(t + m.dur + 0.1);
      oscSub.stop(t + m.dur + 0.1);
    });
  }

  /**
   * Auspicious Thavil & Chenda Melam festive percussion rhythm (மங்கள தவில் & செண்டா)
   * Pattern: Dheem... Tha... Dheem... Tha... Tha-Ka-Dhi-Mi Tha-Ka-Jun!
   */
  private synthThavilRhythm(ctx: AudioContext, startTime: number): void {
    const beats = [
      { t: 0.00, type: 'thoppi' },
      { t: 0.45, type: 'valanthalai' },
      { t: 0.90, type: 'thoppi' },
      { t: 1.35, type: 'valanthalai' },
      { t: 1.80, type: 'valanthalai' },
      { t: 2.05, type: 'valanthalai' },
      { t: 2.30, type: 'thoppi' },
      { t: 2.55, type: 'valanthalai' },
      { t: 2.80, type: 'valanthalai' },
      { t: 3.00, type: 'valanthalai' },
      { t: 3.25, type: 'thoppi' }
    ];

    beats.forEach(b => {
      const beatTime = startTime + b.t;
      if (b.type === 'thoppi') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(125, beatTime);
        osc.frequency.exponentialRampToValueAtTime(42, beatTime + 0.28);

        gain.gain.setValueAtTime(0.0001, beatTime);
        gain.gain.exponentialRampToValueAtTime(0.24, beatTime + 0.006);
        gain.gain.exponentialRampToValueAtTime(0.0001, beatTime + 0.45);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(beatTime);
        osc.stop(beatTime + 0.5);
      } else {
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(480, beatTime);
        osc.frequency.exponentialRampToValueAtTime(180, beatTime + 0.08);

        filter.type = 'highpass';
        filter.frequency.setValueAtTime(1200, beatTime);

        gain.gain.setValueAtTime(0.0001, beatTime);
        gain.gain.exponentialRampToValueAtTime(0.14, beatTime + 0.003);
        gain.gain.exponentialRampToValueAtTime(0.0001, beatTime + 0.12);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        osc.start(beatTime);
        osc.stop(beatTime + 0.15);
      }
    });
  }

  /**
   * Resonant Festive Drum / Chenda Melam strike
   */
  private synthFestiveDrum(ctx: AudioContext, startTime: number): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    // Pitch drops sharply like an acoustic skin impact
    osc.frequency.setValueAtTime(140, startTime);
    osc.frequency.exponentialRampToValueAtTime(45, startTime + 0.28);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(0.28, startTime + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.5);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + 0.55);
  }

  /**
   * Sparklers / Fireworks fizz and granular crackle
   */
  private synthSparklerCrackles(ctx: AudioContext, startTime: number, duration: number): void {
    const bufferSize = ctx.sampleRate * 0.08;
    const burstCount = Math.floor(duration * 6);

    for (let i = 0; i < burstCount; i++) {
      const burstTime = startTime + (Math.random() * duration);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let j = 0; j < bufferSize; j++) {
        data[j] = (Math.random() * 2 - 1) * Math.exp(-j / (bufferSize * 0.3));
      }

      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(2800 + (Math.random() * 2500), burstTime);

      const gain = ctx.createGain();
      const burstVol = 0.02 + (Math.random() * 0.04);
      gain.gain.setValueAtTime(burstVol, burstTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, burstTime + 0.07);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      noise.start(burstTime);
      noise.stop(burstTime + 0.08);
    }
  }

  /**
   * Brass Fanfare for National Festivals
   */
  private synthBrassFanfare(ctx: AudioContext, startTime: number): void {
    const chords = [
      { t: 0, f: [440, 554.37, 659.25] },
      { t: 0.35, f: [493.88, 622.25, 739.99] },
      { t: 0.75, f: [554.37, 698.46, 830.61] }
    ];

    chords.forEach(ch => {
      ch.f.forEach(freq => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const t = startTime + ch.t;

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);

        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.04, t + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(t);
        osc.stop(t + 1.25);
      });
    });
  }

  /**
   * Ambient Sitar Drone for Sacred Festivals
   */
  private synthAmbientSitarDrone(ctx: AudioContext, startTime: number, freq: number): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, startTime);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(800, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(0.05, startTime + 0.4);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 4.0);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + 4.1);
  }

  /**
   * Church Bell chime for Christmas
   */
  private synthChurchBell(ctx: AudioContext, startTime: number, freq: number): void {
    this.synthTempleBell(ctx, startTime, freq);
    this.synthTempleBell(ctx, startTime + 0.4, freq * 1.25);
  }
}
