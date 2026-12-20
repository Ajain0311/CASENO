/**
 * Retries an async operation up to `retries` times with linear/exponential backoff.
 */
export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  retries = 2,
  baseDelayMs = 350,
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt < retries) {
        await new Promise<void>((resolve) => {
          setTimeout(resolve, baseDelayMs * (attempt + 1));
        });
      }
    }
  }
  throw lastError;
}

function appendRetryParam(src: string, attempt: number): string {
  if (attempt <= 0 || src.startsWith('data:') || src.startsWith('blob:')) return src;
  const sep = src.includes('?') ? '&' : '?';
  return `${src}${sep}_retry=${attempt}`;
}

/**
 * Loads an HTMLImageElement and retries twice with backoff on transient failures.
 */
export function loadImageWithRetry(
  src: string,
  retries = 2,
  baseDelayMs = 350,
): Promise<HTMLImageElement> {
  let attempt = 0;
  return retryWithBackoff(async () => {
    const currentAttempt = attempt;
    attempt += 1;
    const image = new Image();
    image.decoding = 'async';
    image.src = appendRetryParam(src, currentAttempt);
    if (typeof image.decode === 'function') {
      await image.decode();
    } else {
      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = () => reject(new Error(`Failed to load image: ${src}`));
      });
    }
    return image;
  }, retries, baseDelayMs);
}
