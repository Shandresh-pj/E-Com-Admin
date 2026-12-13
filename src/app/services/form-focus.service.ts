import { Injectable, NgZone } from '@angular/core';

@Injectable({
  providedIn: 'root',
})
export class FormFocusService {
  private initialized = false;
  private guidedForms = new WeakSet<HTMLFormElement>();
  private lastFocusedForm: HTMLFormElement | null = null;
  private lastFocusedControl: HTMLElement | null = null;
  private lastPointerTarget: HTMLElement | null = null;
  private lastPointerTime = 0;

  constructor(private ngZone: NgZone) {}

  init(): void {
    if (this.initialized || typeof document === 'undefined') return;
    this.initialized = true;

    this.ngZone.runOutsideAngular(() => {
      document.addEventListener('pointerdown', this.onPointerDown, true);
      document.addEventListener('focusin', this.onFocusIn, true);
      document.addEventListener('submit', this.onSubmit, false);
      document.addEventListener('click', this.onClick, true);
      document.addEventListener('keydown', this.onKeyDown, true);
      document.addEventListener('change', this.onChange, true);
      document.addEventListener('reset', this.onReset, true);
    });
  }

  /**
   * Focuses and scrolls to the first empty/invalid required control inside a form or container.
   * Returns true if an invalid control was found and focused.
   */
  focusFirstInvalid(container?: HTMLFormElement | HTMLElement | null): boolean {
    const formEl = this.resolveFormElement(container);
    if (!formEl) return false;

    const invalidControls = this.getInvalidControls(formEl);
    if (invalidControls.length === 0) {
      this.clearGuidedFocus(formEl);
      return false;
    }

    this.markGuided(formEl);
    this.focusControl(invalidControls[0]);
    return true;
  }

  /**
   * Moves focus to the next empty/invalid required field after the given control.
   */
  advanceFromControl(controlEl: HTMLElement | null): boolean {
    if (!controlEl) return false;
    const formEl = controlEl.closest('form') as HTMLFormElement | null;
    if (!formEl) return false;

    const nextInvalid = this.findNextInvalidControl(formEl, controlEl);
    if (!nextInvalid) {
      this.clearGuidedFocus(formEl);
      return false;
    }

    this.markGuided(formEl);
    this.focusControl(nextInvalid);
    return true;
  }

  clearGuidedFocus(formEl?: HTMLFormElement | null): void {
    if (!formEl) return;
    this.guidedForms.delete(formEl);
    delete formEl.dataset['guidedFocus'];
  }

  private resolveFormElement(container?: HTMLFormElement | HTMLElement | null): HTMLFormElement | null {
    if (!container) {
      const active = document.activeElement as HTMLElement | null;
      return (active?.closest('form') as HTMLFormElement | null) || null;
    }
    if (container instanceof HTMLFormElement) return container;
    return (container.querySelector('form') as HTMLFormElement | null) || (container.closest('form') as HTMLFormElement | null);
  }

  private markGuided(formEl: HTMLFormElement): void {
    this.guidedForms.add(formEl);
    formEl.dataset['guidedFocus'] = 'true';
  }

  private onPointerDown = (event: PointerEvent): void => {
    const target = event.target as HTMLElement | null;
    this.lastPointerTarget = target;
    this.lastPointerTime = Date.now();

    // Handle Angular Material single-select option, datepicker cells & medicine typeahead clicks
    if (target) {
      const optionEl = target.closest('.mat-mdc-option, mat-option, [role="option"]') as HTMLElement | null;
      const calendarCellEl = target.closest('.mat-calendar-body-cell:not(.mat-calendar-body-disabled)') as HTMLElement | null;

      if (optionEl) {
        const selectPanel = optionEl.closest('.mat-mdc-select-panel, [role="listbox"]');
        const isMulti = selectPanel?.getAttribute('aria-multiselectable') === 'true';
        if (!isMulti) {
          this.scheduleOverlayAdvance();
        }
      } else if (calendarCellEl) {
        this.scheduleOverlayAdvance();
      } else if (target.closest('.hc-med-option')) {
        this.scheduleOverlayAdvance();
      }
    }
  };

  private overlayAdvanceTimer: any = null;

  private scheduleOverlayAdvance(): void {
    const formEl = this.lastFocusedForm;
    const ctrlEl = this.lastFocusedControl;
    if (!formEl || !ctrlEl || !this.guidedForms.has(formEl)) return;

    if (this.overlayAdvanceTimer) {
      clearTimeout(this.overlayAdvanceTimer);
      this.overlayAdvanceTimer = null;
    }

    const startedAt = Date.now();
    const attemptAdvance = () => {
      if (!document.body.contains(formEl) || !document.body.contains(ctrlEl)) return;
      if (document.querySelector('.swal2-container')) return;

      const overlayOpen = Boolean(
        document.querySelector('.mat-mdc-select-panel, mat-datepicker-content, mat-calendar')
      );
      if (overlayOpen && Date.now() - startedAt < 700) {
        this.overlayAdvanceTimer = setTimeout(attemptAdvance, 50);
        return;
      }

      // Wait one short tick after overlay detaches so Material's focus restoration
      // completes BEFORE we advance focus to the next empty required control.
      this.overlayAdvanceTimer = setTimeout(() => {
        if (!document.body.contains(formEl) || !document.body.contains(ctrlEl)) return;
        if (!this.isControlInvalid(ctrlEl)) {
          const next = this.findNextInvalidControl(formEl, ctrlEl);
          if (next) {
            this.focusControl(next);
          } else {
            this.clearGuidedFocus(formEl);
          }
        }
      }, 60);
    };

    this.overlayAdvanceTimer = setTimeout(attemptAdvance, 140);
  }

  private onFocusIn = (event: FocusEvent): void => {
    const target = event.target as HTMLElement | null;
    if (!target) return;
    if (target.closest('.cdk-overlay-container, .mat-mdc-select-panel, mat-datepicker-content, [role="listbox"]')) return;

    const formEl = target.closest('form') as HTMLFormElement | null;
    if (!formEl) return;

    const ctrl = this.normalizeControlElement(target);
    if (ctrl) {
      this.lastFocusedForm = formEl;
      this.lastFocusedControl = ctrl;
    }
  };

  private onSubmit = (event: SubmitEvent): void => {
    const formEl = event.target as HTMLFormElement | null;
    if (!formEl) return;

    setTimeout(() => {
      this.evaluateFormAfterSubmit(formEl);
    }, 40);
  };

  private onClick = (event: MouseEvent): void => {
    const target = event.target as HTMLElement | null;
    const btn = target?.closest('button') as HTMLButtonElement | null;
    if (!btn) return;

    const formEl = btn.closest('form') as HTMLFormElement | null;
    if (!formEl) return;

    // Skip Cancel / Back / Close / Add / Delete / Toggle buttons inside forms
    if (this.isNonSubmitButton(btn)) return;

    // For type="button" submit buttons (legacy templates), trigger focus check after click handler
    if (btn.type === 'button' && this.looksLikeSubmitButton(btn)) {
      setTimeout(() => {
        this.evaluateFormAfterSubmit(formEl);
      }, 45);
    }
  };

  private isNonSubmitButton(btn: HTMLButtonElement): boolean {
    const cls = btn.className || '';
    if (
      cls.includes('Cancel_Button') ||
      cls.includes('btn-cancel') ||
      cls.includes('btn-remove') ||
      cls.includes('btn-thumb-remove') ||
      cls.includes('btn-row-delete') ||
      cls.includes('mat-datepicker-toggle')
    ) {
      return true;
    }
    if (btn.closest('mat-datepicker-toggle')) return true;
    const text = (btn.textContent || '').trim().toLowerCase();
    return /^(cancel|back|close|reset|remove|delete|add\b)/.test(text);
  }

  private looksLikeSubmitButton(btn: HTMLButtonElement): boolean {
    if (btn.type === 'submit') return true;
    const text = (btn.textContent || '').trim().toLowerCase();
    return /(submit|save|update|create|publish|record|place|confirm|register|apply|send|login|pay)/.test(text);
  }

  private evaluateFormAfterSubmit(formEl: HTMLFormElement): void {
    if (!document.body.contains(formEl)) return;
    // Do not steal focus if a SweetAlert or modal alert is currently open
    if (document.querySelector('.swal2-container')) return;

    const invalidControls = this.getInvalidControls(formEl);
    if (invalidControls.length > 0) {
      this.markGuided(formEl);
      this.focusControl(invalidControls[0]);
    } else {
      this.clearGuidedFocus(formEl);
    }
  }

  private onKeyDown = (event: KeyboardEvent): void => {
    const target = event.target as HTMLElement | null;
    if (!target) return;
    const formEl = target.closest('form') as HTMLFormElement | null;
    if (!formEl) return;

    const ctrl = this.normalizeControlElement(target);
    if (!ctrl) return;

    if (event.key === 'Enter') {
      // Allow Enter newlines inside textarea or button activation or open overlay selections
      if (target instanceof HTMLTextAreaElement || target instanceof HTMLButtonElement) return;
      if (document.querySelector('.mat-mdc-select-panel .mat-mdc-option, mat-calendar .mat-calendar-body-cell')) {
        if (this.guidedForms.has(formEl)) {
          this.scheduleOverlayAdvance();
        }
        return;
      }

      // Defer check slightly so Angular Forms updates ng-invalid / validity before we advance
      const invalidNow = this.isControlInvalid(ctrl);
      if (invalidNow) {
        event.preventDefault();
        event.stopPropagation();
        this.markGuided(formEl);
        this.triggerTouchedState(ctrl);
        this.focusControl(ctrl);
        return;
      }

      const nextInvalid = this.findNextInvalidControl(formEl, ctrl);
      if (nextInvalid) {
        event.preventDefault();
        event.stopPropagation();
        this.markGuided(formEl);
        this.focusControl(nextInvalid);
      }
      return;
    }

    if (event.key === 'Tab' && !event.shiftKey && this.guidedForms.has(formEl)) {
      if (!this.isControlInvalid(ctrl)) {
        const nextInvalid = this.findNextInvalidControl(formEl, ctrl);
        if (nextInvalid && nextInvalid !== ctrl) {
          event.preventDefault();
          this.focusControl(nextInvalid);
        } else if (!nextInvalid) {
          this.clearGuidedFocus(formEl);
        }
      }
    }
  };

  private onChange = (event: Event): void => {
    const target = event.target as HTMLElement | null;
    if (!target) return;
    const formEl = target.closest('form') as HTMLFormElement | null;
    if (!formEl || !this.guidedForms.has(formEl)) return;

    const ctrl = this.normalizeControlElement(target);
    if (!ctrl) return;

    // Wait briefly for Angular reactive validators and any click target settling
    setTimeout(() => {
      if (!document.body.contains(formEl) || !document.body.contains(ctrl)) return;
      if (document.querySelector('.swal2-container')) return;
      if (this.didUserClickAnotherInteractiveTarget(ctrl)) return;

      if (!this.isControlInvalid(ctrl)) {
        const nextInvalid = this.findNextInvalidControl(formEl, ctrl);
        if (nextInvalid) {
          this.focusControl(nextInvalid);
        } else {
          this.clearGuidedFocus(formEl);
        }
      }
    }, 150);
  };

  private onReset = (event: Event): void => {
    const formEl = event.target as HTMLFormElement | null;
    this.clearGuidedFocus(formEl);
  };

  private didUserClickAnotherInteractiveTarget(currentCtrl: HTMLElement): boolean {
    if (Date.now() - this.lastPointerTime > 350 || !this.lastPointerTarget) {
      return false;
    }
    const clickedInteractive = this.lastPointerTarget.closest(
      'input, textarea, select, mat-select, button, a, [tabindex], .media-dropzone-card, .gallery-add-tile'
    ) as HTMLElement | null;

    if (!clickedInteractive) return false;

    const currentField = currentCtrl.closest('mat-form-field, .field-container, .ck-field, .pf-field, .cal-field, .cp-field, .form-field-group');
    const clickedField = clickedInteractive.closest('mat-form-field, .field-container, .ck-field, .pf-field, .cal-field, .cp-field, .form-field-group');

    // If click was inside the SAME form-field (e.g. datepicker toggle or scanner button), let guided logic handle completion
    if (currentField && clickedField && currentField === clickedField) {
      return false;
    }
    return clickedInteractive !== currentCtrl;
  }

  private normalizeControlElement(el: HTMLElement): HTMLElement | null {
    if (el.matches('input, textarea, select, mat-select, .hc-clock-display')) return el;
    const matSelect = el.closest('mat-select') as HTMLElement | null;
    if (matSelect) return matSelect;
    const clockDisplay = el.closest('.hc-clock-display') as HTMLElement | null;
    if (clockDisplay) return clockDisplay;
    return null;
  }

  private triggerTouchedState(ctrl: HTMLElement): void {
    ctrl.dispatchEvent(new FocusEvent('blur', { bubbles: false }));
  }

  private isControlInvalid(el: HTMLElement): boolean {
    if (el.classList.contains('ng-invalid')) return true;
    if ((el as HTMLInputElement).validity && !(el as HTMLInputElement).validity.valid) return true;

    const matField = el.closest('mat-form-field');
    if (matField?.classList.contains('mat-form-field-invalid')) return true;

    // Custom focus proxy for hidden required inputs (e.g. medicine search or clock picker)
    const proxyContainer = el.closest('.hc-med-search-wrap, .hc-clock-field');
    const hiddenControl = proxyContainer?.querySelector('input[type="hidden"]');
    if (hiddenControl?.classList.contains('ng-invalid')) return true;

    return false;
  }

  private isElementVisible(el: HTMLElement): boolean {
    if (el.classList.contains('hidden-file-input')) return false;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
    return el.getClientRects().length > 0;
  }

  private getInvalidControls(formEl: HTMLFormElement): HTMLElement[] {
    const candidates = Array.from(
      formEl.querySelectorAll<HTMLElement>(
        [
          'input.ng-invalid:not([disabled])',
          'textarea.ng-invalid:not([disabled])',
          'select.ng-invalid:not([disabled])',
          'mat-select.ng-invalid:not([aria-disabled="true"]):not(.mat-mdc-select-disabled)',
          'mat-radio-group.ng-invalid',
          'mat-checkbox.ng-invalid input:not([disabled])',
          'input[required]:invalid:not([disabled])',
          'textarea[required]:invalid:not([disabled])',
          'select[required]:invalid:not([disabled])',
        ].join(', ')
      )
    );

    const seen = new Set<HTMLElement>();
    const results: HTMLElement[] = [];

    for (const el of candidates) {
      let target: HTMLElement | null = el;

      // Resolve hidden inputs with custom interactive proxies (e.g. medicine search or clock trigger)
      if (el instanceof HTMLInputElement && el.type === 'hidden') {
        const container = el.closest('.hc-med-search-wrap, .hc-clock-field');
        const proxy = container?.querySelector<HTMLElement>('input:not([type="hidden"]), .hc-clock-display, button');
        target = proxy || null;
      }

      if (!target || seen.has(target) || !this.isElementVisible(target)) continue;
      seen.add(target);
      results.push(target);
    }

    return results;
  }

  private findNextInvalidControl(formEl: HTMLFormElement, currentCtrl: HTMLElement): HTMLElement | null {
    const invalidControls = this.getInvalidControls(formEl);
    if (invalidControls.length === 0) return null;

    const currentIdx = invalidControls.indexOf(currentCtrl);
    if (currentIdx >= 0) {
      return invalidControls[(currentIdx + 1) % invalidControls.length] === currentCtrl
        ? null
        : invalidControls[(currentIdx + 1) % invalidControls.length];
    }

    // Find first invalid control appearing AFTER currentCtrl in document order
    for (const candidate of invalidControls) {
      const pos = currentCtrl.compareDocumentPosition(candidate);
      if (pos & Node.DOCUMENT_POSITION_FOLLOWING) {
        return candidate;
      }
    }

    return invalidControls[0];
  }

  private focusControl(el: HTMLElement): void {
    const scrollTarget =
      (el.closest('mat-form-field, .field-container, .ck-field, .pf-field, .cal-field, .cp-field, .form-field-group') as HTMLElement | null) ||
      el;

    try {
      scrollTarget.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch {
      scrollTarget.scrollIntoView();
    }

    // Ensure clickable custom triggers (like clock display) are focusable
    if (!el.matches('input, textarea, select, button, a') && !el.hasAttribute('tabindex')) {
      el.setAttribute('tabindex', '0');
    }

    try {
      el.focus({ preventScroll: true });
    } catch {
      el.focus();
    }
    scrollTarget.classList.remove('guided-focus-ring');
    void scrollTarget.offsetWidth;
    scrollTarget.classList.add('guided-focus-ring');
    setTimeout(() => scrollTarget.classList.remove('guided-focus-ring'), 950);
  }
}
