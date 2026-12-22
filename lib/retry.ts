const ATTEMPTS = 4;

/**
 * Runs a call again when the backend answers `aborted`, which means too many
 * people changed the same thing at once and nothing was saved. The random
 * wait stops everyone from retrying at the same moment.
 *
 * Other errors aren't retried, because the call might have gone through.
 */
export async function withRetry<T>(call: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await call();
    } catch (err) {
      const aborted = (err as { code?: string }).code === 'functions/aborted';
      if (!aborted || attempt === ATTEMPTS) throw err;
      await new Promise((r) => setTimeout(r, Math.random() * 200 * attempt));
    }
  }
}
