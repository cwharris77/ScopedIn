type MeasureInWindowFn = (
  cb: (x: number, y: number, w: number, h: number) => void,
) => void;
type TargetRef = { measureInWindow: MeasureInWindowFn };
type MeasureResult = { x: number; y: number; width: number; height: number };
type ReadyCallback = () => void;

const registry = new Map<string, TargetRef>();
const subscribers = new Map<string, Set<ReadyCallback>>();
// Per-step side effect callbacks (e.g. trigger navigation after cutout tap)
const actions = new Map<string, () => void>();

export const onboardingTargetRegistry = {
  register(step: string, ref: TargetRef): void {
    registry.set(step, ref);
    subscribers.get(step)?.forEach((cb) => cb());
    subscribers.delete(step);
  },

  unregister(step: string): void {
    registry.delete(step);
  },

  /** Register a side effect to run when the step's spotlight cutout is tapped */
  registerAction(step: string, action: () => void): void {
    actions.set(step, action);
  },

  unregisterAction(step: string): void {
    actions.delete(step);
  },

  /** Called by OnboardingOverlay after advance() — runs any registered side effect */
  triggerAction(step: string): void {
    actions.get(step)?.();
  },

  measure(step: string): Promise<MeasureResult | null> {
    return new Promise((resolve) => {
      const ref = registry.get(step);
      if (!ref) return resolve(null);
      ref.measureInWindow((x, y, width, height) =>
        resolve({ x, y, width, height }),
      );
    });
  },

  whenReady(step: string, timeoutMs = 3000): Promise<boolean> {
    if (registry.has(step)) return Promise.resolve(true);
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        subscribers.get(step)?.delete(cb);
        resolve(false);
      }, timeoutMs);
      const cb = () => {
        clearTimeout(timer);
        resolve(true);
      };
      if (!subscribers.has(step)) subscribers.set(step, new Set());
      subscribers.get(step)!.add(cb);
    });
  },
};
