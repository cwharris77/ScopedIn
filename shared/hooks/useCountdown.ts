import { useCallback, useEffect, useRef, useState } from 'react';

type UseCountdownOptions = {
  initialValue?: number;
  onReachZero?: () => void;
};

/**
 * Countdown timer that ticks down every second from initialSeconds when started.
 * Use for resend cooldowns, rate limits, etc.
 *
 * @param initialSeconds - Seconds to count down from when startCountdown is called
 * @param optionsOrInitial - Optional initial value, or { initialValue, onReachZero }
 * @returns [remainingSeconds, startCountdown]
 */
export function useCountdown(
  initialSeconds: number,
  optionsOrInitial: number | UseCountdownOptions = 0
): [number, () => void] {
  const opts =
    typeof optionsOrInitial === 'number'
      ? { initialValue: optionsOrInitial }
      : optionsOrInitial;
  const { initialValue = 0, onReachZero } = opts;
  const [countdown, setCountdown] = useState(initialValue);
  const startCountdown = useCallback(() => setCountdown(initialSeconds), [initialSeconds]);
  const onReachZeroRef = useRef(onReachZero);
  onReachZeroRef.current = onReachZero;

  /* eslint-disable-next-line no-restricted-syntax -- setInterval for countdown tick; encapsulated in shared hook */
  useEffect(() => {
    if (countdown <= 0) return;
    const id = setInterval(() => {
      setCountdown((prev) => {
        const next = Math.max(0, prev - 1);
        if (next === 0) onReachZeroRef.current?.();
        return next;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [countdown]);

  return [countdown, startCountdown];
}
