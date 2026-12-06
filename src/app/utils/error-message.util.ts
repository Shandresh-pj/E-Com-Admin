import { HttpErrorResponse } from '@angular/common/http';
import { AbstractControl, FormArray, FormGroup } from '@angular/forms';

export interface FriendlyErrorResult {
  title: string;
  message: string;
}

const FIELD_LABELS: Record<string, string> = {
  name: 'Name',
  product_name: 'Product Name',
  base_unit: 'Base Unit',
  product_type: 'Product Type',
  sale_channel: 'Sale Channel',
  price: 'Selling Price',
  purchase_cost: 'Purchase Cost',
  retail_price: 'Retail Price',
  wholesale_price: 'Wholesale Price',
  dealer_price: 'Dealer Price',
  stock: 'Stock',
  stock_in_hand: 'Stock Quantity',
  barcode: 'Barcode',
  manufacture_date: 'Manufacture Date',
  expiry_date: 'Expiry Date',
  low_stock_threshold: 'Low Stock Threshold',
  critical_stock_threshold: 'Critical Stock Threshold',
  unit_name: 'Unit Name',
  conversion_to_base: 'Conversion Rate',
  email: 'Email Address',
  phone: 'Mobile Number',
  mobilenumber: 'Mobile Number',
  password: 'Password',
  currentPassword: 'Current Password',
  newPassword: 'New Password',
  confirmPassword: 'Confirm Password',
  company_id: 'Company',
  branch_id: 'Branch',
  branch_name: 'Branch',
  role_id: 'Role',
  userType: 'User Type',
  gst_number: 'GST Number',
  StatusId: 'Status',
  StatusCode: 'Status Code',
  StatusFor: 'Status For',
  patient_id: 'Patient',
  doctor_id: 'Doctor',
  medicine_id: 'Medicine',
  batch_no: 'Batch Number',
  batch_number: 'Batch Number',
  from_date: 'Start Date',
  to_date: 'End Date',
  start_date: 'Start Date',
  holiday_date: 'Holiday Date',
  holiday_name: 'Holiday Name',
  code: 'Code',
  amount: 'Amount',
  quantity: 'Quantity',
};

/**
 * Converts a field/column identifier (e.g. "stock_in_hand", "userType") into a
 * readable label (e.g. "Stock In Hand", "User Type").
 */
export function humanizeFieldName(field: string): string {
  const clean = (field || '').trim();
  if (!clean) return 'Field';
  if (FIELD_LABELS[clean]) return FIELD_LABELS[clean];

  return clean
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_\-.]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function stripHtmlTags(raw: string): string {
  return raw
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Extracts structured validation messages from common backend error formats
 * (Express-validator, Sequelize, Zod, Joi, NestJS, Laravel, plain objects).
 */
export function formatValidationErrors(errorData: any): string[] {
  if (!errorData) return [];

  if (typeof errorData === 'string') {
    const cleaned = stripHtmlTags(errorData);
    return cleaned ? [cleaned] : [];
  }

  const lines: string[] = [];
  const seen = new Set<string>();

  const pushLine = (line: string) => {
    const trimmed = translateTechnicalMessage(line).trim();
    if (trimmed && !seen.has(trimmed.toLowerCase())) {
      seen.add(trimmed.toLowerCase());
      lines.push(trimmed);
    }
  };

  if (typeof errorData.message === 'string' && errorData.message.trim()) {
    pushLine(errorData.message);
  } else if (typeof errorData.error === 'string' && errorData.error.trim()) {
    pushLine(errorData.error);
  }

  const arraySource = Array.isArray(errorData.errors)
    ? errorData.errors
    : Array.isArray(errorData.details)
      ? errorData.details
      : null;

  if (arraySource) {
    for (const item of arraySource) {
      if (typeof item === 'string') {
        pushLine(item);
      } else if (item && typeof item === 'object') {
        const field = item.field || item.path || item.param || item.property;
        const msg = item.msg || item.message || item.error;
        if (field && msg) {
          const fieldLabel = humanizeFieldName(Array.isArray(field) ? field.join(' ') : String(field));
          const msgStr = String(msg).trim();
          if (msgStr.toLowerCase().includes(fieldLabel.toLowerCase())) {
            pushLine(msgStr);
          } else {
            pushLine(`${fieldLabel}: ${msgStr}`);
          }
        } else if (msg) {
          pushLine(String(msg));
        }
      }
    }
  } else if (errorData.errors && typeof errorData.errors === 'object') {
    for (const [key, val] of Object.entries(errorData.errors)) {
      const label = humanizeFieldName(key);
      if (Array.isArray(val)) {
        val.forEach((v) => pushLine(`${label}: ${String(v)}`));
      } else if (val !== null && val !== undefined && typeof val !== 'object') {
        pushLine(`${label}: ${String(val)}`);
      }
    }
  } else if (lines.length === 0 && typeof errorData === 'object') {
    for (const [key, val] of Object.entries(errorData)) {
      if (['status', 'statusCode', 'success', 'timestamp', 'stack'].includes(key)) continue;
      if (Array.isArray(val)) {
        pushLine(`${humanizeFieldName(key)}: ${val.map(String).join(', ')}`);
      } else if (typeof val === 'string' && val.trim()) {
        pushLine(`${humanizeFieldName(key)}: ${val}`);
      }
    }
  }

  return lines;
}

/**
 * Translates raw database, ORM, HTTP, or runtime strings into clear,
 * user-friendly messages without jargon or stack traces.
 */
export function translateTechnicalMessage(rawMessage: string): string {
  const msg = (rawMessage || '').trim();
  if (!msg) return '';

  const lower = msg.toLowerCase();

  if (lower === '[object object]' || lower === 'internal error') {
    return 'Something went wrong while processing your request. Please try again.';
  }

  // Unique / duplicate constraint
  if (
    lower.includes('duplicate key') ||
    lower.includes('unique constraint') ||
    lower.includes('sequelizeuniqueconstrainterror') ||
    lower.includes('er_dup_entry')
  ) {
    const colMatch =
      msg.match(/Key\s*\(([^)]+)\)=/i) ||
      msg.match(/column\s+"?([a-zA-Z0-9_]+)"?/i) ||
      msg.match(/for key\s+'([^']+)'/i);
    if (colMatch?.[1]) {
      const fieldName = humanizeFieldName(colMatch[1].split('.').pop() || colMatch[1]);
      return `This ${fieldName} already exists. Please enter a different ${fieldName.toLowerCase()}.`;
    }
    return 'A record with these details already exists. Please use unique values and try again.';
  }

  // NOT NULL violation
  if (
    lower.includes('violates not-null constraint') ||
    lower.includes('cannot be null') ||
    lower.includes('not null constraint failed')
  ) {
    const colMatch = msg.match(/column\s+"?([a-zA-Z0-9_]+)"?/i) || msg.match(/"([a-zA-Z0-9_]+)"\s+cannot be null/i);
    if (colMatch?.[1]) {
      const fieldName = humanizeFieldName(colMatch[1]);
      return `${fieldName} is required. Please fill it in and try again.`;
    }
    return 'One or more required fields are missing. Please complete all required fields and try again.';
  }

  // Foreign key violation
  if (
    lower.includes('violates foreign key constraint') ||
    lower.includes('foreign key constraint fails') ||
    lower.includes('er_no_referenced_row')
  ) {
    return 'This item cannot be saved or deleted because a linked record is missing or still in use.';
  }

  // Invalid numeric / type syntax
  if (
    lower.includes('invalid input syntax') ||
    lower.includes('invalid integer') ||
    lower.includes('for type integer') ||
    lower.includes('for type numeric') ||
    (lower.includes('nan') && lower.includes('syntax'))
  ) {
    return 'One or more values are in an invalid format (for example, letters were entered where a number or valid selection is required). Please check your entries.';
  }

  // File size / upload errors
  if (lower.includes('limit_file_size') || lower.includes('file too large') || lower.includes('entity too large')) {
    return 'The selected file is too large to upload. Please choose a smaller file and try again.';
  }

  // Network / timeout errors
  if (lower.includes('econnrefused') || lower.includes('enotfound') || lower.includes('etimedout')) {
    return 'Cannot connect to the server right now. Please check your connection and try again.';
  }

  // Express "Cannot POST /api/..." HTML responses
  const cannotRoute = msg.match(/^Cannot\s+(GET|POST|PUT|PATCH|DELETE)\s+\S+/i);
  if (cannotRoute) {
    return 'This action is currently unavailable on the server. Please refresh the page or contact support.';
  }

  return msg;
}

/**
 * Builds a structured, easy-to-understand title & message from any error object.
 */
export function getFriendlyHttpError(error: any, fallbackContext = 'Operation failed'): FriendlyErrorResult {
  if (!error) {
    return { title: 'Error', message: `${fallbackContext}. Please try again.` };
  }

  if (typeof error === 'string') {
    return { title: 'Error', message: translateTechnicalMessage(error) || `${fallbackContext}.` };
  }

  if (error?.userMessage && typeof error.userMessage === 'string') {
    return {
      title: error.userTitle || 'Error',
      message: error.userMessage,
    };
  }

  if (error?.name === 'TimeoutError') {
    return {
      title: 'Request Timed Out',
      message: 'The server took too long to respond. Please check your internet connection and try again.',
    };
  }

  const isHttp = error instanceof HttpErrorResponse || (error?.status !== undefined && error?.error !== undefined);
  const status: number | undefined = isHttp ? Number(error.status) : undefined;
  const extractedLines = formatValidationErrors(error?.error);
  const combinedDetail = extractedLines.join('\n');

  if (status === 0) {
    return {
      title: 'Connection Error',
      message: 'Cannot reach the server. Please verify your internet connection or ensure the backend server is running.',
    };
  }

  if (status === 400) {
    return {
      title: 'Invalid Request',
      message: combinedDetail || 'Some entered details are invalid or missing. Please review your inputs and try again.',
    };
  }

  if (status === 401) {
    return {
      title: 'Session Expired',
      message: combinedDetail || 'Your login session has expired. Please sign in again to continue.',
    };
  }

  if (status === 403) {
    return {
      title: 'Access Denied',
      message: combinedDetail || 'You do not have permission to perform this action. Contact your administrator if needed.',
    };
  }

  if (status === 404) {
    return {
      title: 'Not Found',
      message: combinedDetail || 'The requested item or service could not be found. It may have been removed or moved.',
    };
  }

  if (status === 409) {
    return {
      title: 'Duplicate Entry',
      message: combinedDetail || 'A record with the same details already exists. Please use a different value.',
    };
  }

  if (status === 413) {
    return {
      title: 'File Too Large',
      message: combinedDetail || 'The uploaded file exceeds the maximum allowed size. Please choose a smaller file.',
    };
  }

  if (status === 422) {
    return {
      title: 'Validation Failed',
      message: combinedDetail || 'Please check the highlighted fields and fix the validation errors.',
    };
  }

  if (status === 429) {
    return {
      title: 'Too Many Requests',
      message: 'You are sending requests too quickly. Please wait a few seconds and try again.',
    };
  }

  if (status !== undefined && status >= 502 && status <= 504) {
    return {
      title: 'Service Unavailable',
      message: 'The server is temporarily unavailable. Please wait a moment and try again.',
    };
  }

  if (status !== undefined && status >= 500) {
    return {
      title: 'Server Error',
      message: combinedDetail || 'A server error occurred while processing your request. Please try again shortly.',
    };
  }

  const rawMsg =
    combinedDetail ||
    (typeof error?.message === 'string' && !error.message.startsWith('Http failure response')
      ? translateTechnicalMessage(error.message)
      : '');

  return {
    title: 'Error',
    message: rawMsg || `${fallbackContext}. Please check your details and try again.`,
  };
}

/**
 * Convenience helper for component error callbacks to always show a clear,
 * readable error message instead of generic "Internal Error" or raw payloads.
 */
export function getErrorMessage(error: any, fallbackContext = 'Something went wrong'): string {
  return getFriendlyHttpError(error, fallbackContext).message;
}

/**
 * Collects easy-to-understand field error labels from an invalid Angular FormGroup/FormArray.
 */
export function collectFormErrorMessages(
  control: AbstractControl,
  customLabels: Record<string, string> = {},
  controlName = ''
): string[] {
  const messages: string[] = [];

  if (control instanceof FormGroup) {
    Object.keys(control.controls).forEach((key) => {
      messages.push(...collectFormErrorMessages(control.controls[key], customLabels, key));
    });
    return messages;
  }

  if (control instanceof FormArray) {
    control.controls.forEach((child, idx) => {
      messages.push(...collectFormErrorMessages(child, customLabels, `${controlName} #${idx + 1}`));
    });
    return messages;
  }

  if (control.invalid && control.errors) {
    const label = customLabels[controlName] || humanizeFieldName(controlName);
    if (control.errors['required'] || control.errors['whitespace']) {
      messages.push(`${label} is required.`);
    } else if (control.errors['email']) {
      messages.push(`${label}: please enter a valid email address.`);
    } else if (control.errors['min']) {
      messages.push(`${label} must be at least ${control.errors['min'].min}.`);
    } else if (control.errors['max']) {
      messages.push(`${label} cannot exceed ${control.errors['max'].max}.`);
    } else if (control.errors['minlength']) {
      messages.push(`${label} must be at least ${control.errors['minlength'].requiredLength} characters.`);
    } else if (control.errors['maxlength']) {
      messages.push(`${label} cannot exceed ${control.errors['maxlength'].requiredLength} characters.`);
    } else if (control.errors['pattern']) {
      messages.push(`${label} format is invalid.`);
    } else if (control.errors['matDatepickerParse']) {
      messages.push(`${label}: please enter a valid date (DD-MM-YYYY).`);
    } else if (control.errors['expiryBeforeMfg']) {
      messages.push(`${label} cannot be earlier than Manufacture Date.`);
    } else if (control.errors['passwordMismatch']) {
      messages.push('Passwords do not match.');
    } else {
      messages.push(`${label} is invalid.`);
    }
  }

  return messages;
}

/**
 * Throws a clean, descriptive Error with clear human context.
 */
export function throwFriendlyError(message: string, details?: string): never {
  const fullMessage = details ? `${message} (${translateTechnicalMessage(details)})` : translateTechnicalMessage(message);
  throw new Error(fullMessage);
}
