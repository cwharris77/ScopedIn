import { useEffect } from 'react';

/**
 * Escape hatch for one-time external sync on mount.
 * Use when you must synchronize with an external system (browser API, native module, third-party SDK)
 * and the behavior is naturally "setup on mount, cleanup on unmount."
 *
 * Never call `useEffect` directly. Use derived state, event handlers, data-fetching libraries,
 * or this hook instead. See .claude/rules/react-hooks-policy.md
 *
 * @see https://gist.github.com/alvinsng/5dd68c6ece355dbdbd65340ec2927b1d
 * @see https://react.dev/learn/you-might-not-need-an-effect
 */
export function useMountEffect(effect: () => void | (() => void)) {
  /* eslint-disable no-restricted-syntax -- useMountEffect: one-time external sync on mount */
  useEffect(effect, []);
}
