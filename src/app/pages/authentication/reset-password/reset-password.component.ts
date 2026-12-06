import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule, FormsModule, AbstractControl, ValidationErrors } from '@angular/forms';
import { Router, RouterModule, ActivatedRoute } from '@angular/router';

import { MaterialModule } from 'src/app/material.module';
import { AlertService } from 'src/app/Securities/Services/alert.service';
import { CommonService } from 'src/app/Securities/Services/common.service';
import { FormFocusService } from 'src/app/services/form-focus.service';
import { getErrorMessage } from 'src/app/utils/error-message.util';

function passwordMatchValidator(control: AbstractControl): ValidationErrors | null {
  const password = control.get('password')?.value;
  const confirmCtrl = control.get('confirmPassword');
  const confirmPassword = confirmCtrl?.value;
  if (password && confirmPassword && password !== confirmPassword) {
    confirmCtrl?.setErrors({ ...(confirmCtrl.errors || {}), passwordMismatch: true });
    return { passwordMismatch: true };
  }
  if (confirmCtrl?.errors?.['passwordMismatch']) {
    const { passwordMismatch, ...rest } = confirmCtrl.errors;
    confirmCtrl.setErrors(Object.keys(rest).length ? rest : null);
  }
  return null;
}

@Component({
  selector: 'app-reset-password',
  standalone: true,
  imports: [
    RouterModule,
    ReactiveFormsModule,
    FormsModule,
    MaterialModule,
  ],
  templateUrl: './reset-password.component.html',
  styleUrl: './reset-password.component.scss'
})
export class ResetPasswordComponent implements OnInit {
  private readonly formFocus = inject(FormFocusService);
  private readonly cdr = inject(ChangeDetectorRef);

  resetForm: FormGroup;
  token = '';
  isResetting = false;
  hideNewPassword = true;
  hideConfirmPassword = true;

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private route: ActivatedRoute,
    private commonService: CommonService,
    private alert: AlertService
  ) {
    this.resetForm = this.fb.group({
      password: ['', [Validators.required, Validators.minLength(8)]],
      confirmPassword: ['', [Validators.required]]
    }, {
      validators: [passwordMatchValidator]
    });
  }

  ngOnInit(): void {
    this.token = this.route.snapshot.paramMap.get('token') || '';
    if (!this.token) {
      this.alert.error('Invalid or missing reset token.');
      this.router.navigate(['/authentication/login']);
    }
  }

  get f() {
    return this.resetForm.controls;
  }

  submitReset(): void {
    if (this.resetForm.invalid) {
      this.resetForm.markAllAsTouched();
      this.cdr.detectChanges();
      this.formFocus.focusFirstInvalid();
      return;
    }
    if (!this.token) {
      return;
    }

    this.isResetting = true;
    const payload = { 
      token: this.token,
      password: this.f['password'].value,
      newPassword: this.f['password'].value,
      new_password: this.f['password'].value
    };

    this.commonService.postApi('password/reset-password', payload).subscribe({
      next: (res: any) => {
        this.isResetting = false;
        this.alert.success(res.message || 'Password successfully reset! Please login.');
        setTimeout(() => {
          this.router.navigate(['/authentication/login']);
        }, 1500);
      },
      error: (err: any) => {
        this.isResetting = false;
        this.alert.error(getErrorMessage(err, 'Failed to reset password. Link may be expired.'));
      }
    });
  }
}
