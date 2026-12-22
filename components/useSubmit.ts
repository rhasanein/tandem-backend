import { useRef, useState } from 'react';
import { errorMessage } from '@/lib/errors';

/** Runs one request at a time and keeps the error to show, if there is one. */
export function useSubmit() {
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (action: () => Promise<void>) => {
    // A ref, because a double tap can happen before `busy` re-renders.
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      running.current = false;
      setBusy(false);
    }
  };

  return { busy, error, submit };
}
