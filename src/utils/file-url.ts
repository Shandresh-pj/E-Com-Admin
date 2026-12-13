import { environment } from 'src/environment/environment';

/**
 * Extracts a raw path/URL string from either a string value or common upload object shapes.
 */
export function extractFilePath(input: unknown): string | null {
  if (!input) return null;
  if (typeof input === 'string') {
    const trimmed = input.trim();
    return trimmed || null;
  }
  if (typeof input === 'object') {
    const obj = input as Record<string, unknown>;
    const candidate = obj['url'] ?? obj['path'] ?? obj['src'] ?? obj['location'] ?? obj['filePath'] ?? obj['image'];
    if (typeof candidate === 'string') {
      const trimmed = candidate.trim();
      return trimmed || null;
    }
  }
  return null;
}

/**
 * Resolves a stored file path (e.g. "/uploads/images/foo.jpg") to a full backend URL
 * using the configured environment base URL, while preserving absolute/data/blob/asset URLs.
 */
export function toFileUrl(path: unknown): string | null {
  const raw = extractFilePath(path);
  if (!raw) return null;

  const normalized = raw.replace(/\\/g, '/');
  if (
    normalized.startsWith('http://') ||
    normalized.startsWith('https://') ||
    normalized.startsWith('data:') ||
    normalized.startsWith('blob:') ||
    normalized.startsWith('//')
  ) {
    return normalized;
  }

  if (normalized.startsWith('assets/') || normalized.startsWith('/assets/')) {
    return normalized.startsWith('/') ? normalized.slice(1) : normalized;
  }

  const baseSource = environment.apiUrl || environment.socketUrl || '';
  const baseUrl = baseSource.replace(/\/api\/?$/, '').replace(/\/+$/, '');
  const cleanPath = normalized.replace(/^\/+/, '');
  return baseUrl ? `${baseUrl}/${cleanPath}` : `/${cleanPath}`;
}

/**
 * Normalizes product/entity gallery `images` fields from arrays, JSON-encoded strings,
 * comma-separated strings, or object arrays into a deduplicated list of non-empty paths.
 */
export function parseImageList(raw: unknown): string[] {
  if (!raw) return [];

  let items: unknown[] = [];
  if (Array.isArray(raw)) {
    items = raw;
  } else if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        items = Array.isArray(parsed) ? parsed : [trimmed];
      } catch {
        items = [trimmed];
      }
    } else if (trimmed.startsWith('data:') || trimmed.startsWith('blob:')) {
      items = [trimmed];
    } else if (trimmed.includes(',')) {
      items = trimmed.split(',').map(s => s.trim());
    } else {
      items = [trimmed];
    }
  } else {
    items = [raw];
  }

  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of items) {
    const path = extractFilePath(item);
    if (path && !seen.has(path)) {
      seen.add(path);
      result.push(path);
    }
  }
  return result;
}

/**
 * Returns the primary display image path for a product, falling back to its first
 * gallery image when `image` is empty or missing.
 */
export function getProductPrimaryImage(product: any): string | null {
  const direct = extractFilePath(product?.image);
  if (direct) return direct;
  const gallery = parseImageList(product?.images);
  return gallery.length > 0 ? gallery[0] : null;
}

/**
 * Unwraps single-record API responses across `{ data: { data } }`, `{ data: [...] }`,
 * `{ data: {...} }`, `[...]`, or unwrapped entity objects.
 */
export function unwrapSingleRecord<T = any>(res: any, fallback: T): T {
  const candidate = res?.data?.data ?? res?.data ?? res;
  const item = Array.isArray(candidate) ? candidate[0] : candidate;
  if (item && typeof item === 'object' && !Array.isArray(item) && Object.keys(item).length > 0) {
    return item as T;
  }
  return fallback;
}
