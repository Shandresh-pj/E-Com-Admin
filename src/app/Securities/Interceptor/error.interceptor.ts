import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { AlertService } from '../Services/alert.service';
import { AuthService } from '../Services/auth.service';
import { TokenService } from '../Services/token.service';
import { getFriendlyHttpError } from 'src/app/utils/error-message.util';

/**
 * Global HTTP functional interceptor — enriches errors with easy-to-understand
 * user messages and shows a fallback alert if the calling component doesn't
 * display its own alert for the same failure.
 */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const alert = inject(AlertService);
  const auth = inject(AuthService);
  const tokenService = inject(TokenService);

  return next(req).pipe(
    catchError((error: HttpErrorResponse | any) => {
      // Suppress genuinely background / polling / localization endpoints whose
      // background GET failures shouldn't disrupt public pages or UI flow.
      const isMutation = !['GET', 'HEAD', 'OPTIONS'].includes(req.method.toUpperCase());
      const isSilentEndpoint =
        req.url.includes('/auth/me/permissions') ||
        req.url.includes('/notifications') ||
        req.url.includes('/devices') ||
        (!isMutation && (
          req.url.includes('/languages') ||
          req.url.includes('/translations') ||
          req.url.includes('/assets/i18n') ||
          req.url.includes('/health') ||
          req.url.includes('/subscription-plans') ||
          (!tokenService.isLoggedIn() && error?.status === 0)
        ));

      if (isSilentEndpoint) {
        return throwError(() => error);
      }

      const friendly = getFriendlyHttpError(error);
      try {
        if (error && typeof error === 'object') {
          error.userMessage = friendly.message;
          error.userTitle = friendly.title;
        }
      } catch {
        // Ignore if error object is frozen
      }

      if (error instanceof HttpErrorResponse) {
        // 401 is handled exclusively by authInterceptor (token refresh / logout).
        const shouldAutoNotify =
          error.status === 0 ||
          error.status === 400 ||
          error.status === 403 ||
          (error.status === 404 && isMutation) ||
          error.status === 409 ||
          error.status === 413 ||
          error.status === 422 ||
          error.status === 429 ||
          error.status >= 500;

        if (shouldAutoNotify) {
          const capturedAt = Date.now();
          if (error.status === 403) {
            auth.refreshPermissions().subscribe({ error: () => {} });
          }
          // Defer 1 tick so component error callbacks that call alert.error(...)
          // take priority without flashing two overlapping alerts.
          setTimeout(() => {
            if (alert.wasAlertShownSince(capturedAt)) return;
            if (error.status === 400 || error.status === 409 || error.status === 429) {
              alert.warning(friendly.message, friendly.title);
            } else {
              alert.error(friendly.message, friendly.title);
            }
          }, 0);
        }
      }

      return throwError(() => error);
    })
  );
};
