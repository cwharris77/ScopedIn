import { onboardingTargetRegistry } from '@/lib/onboardingTargetRegistry';

const makeRef = (x = 0, y = 0, w = 100, h = 50) => ({
  measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) =>
    cb(x, y, w, h),
});

beforeEach(() => {
  onboardingTargetRegistry.unregister('step-a');
  onboardingTargetRegistry.unregister('step-b');
});

afterEach(() => {
  jest.useRealTimers();
});

test('measure returns null when step not registered', async () => {
  expect(await onboardingTargetRegistry.measure('step-a')).toBeNull();
});

test('measure returns coords after register', async () => {
  onboardingTargetRegistry.register('step-a', makeRef(10, 20, 80, 40));
  expect(await onboardingTargetRegistry.measure('step-a')).toEqual({
    x: 10,
    y: 20,
    width: 80,
    height: 40,
  });
});

test('measure returns null after unregister', async () => {
  onboardingTargetRegistry.register('step-a', makeRef());
  onboardingTargetRegistry.unregister('step-a');
  expect(await onboardingTargetRegistry.measure('step-a')).toBeNull();
});

test('whenReady resolves true immediately if already registered', async () => {
  onboardingTargetRegistry.register('step-a', makeRef());
  expect(await onboardingTargetRegistry.whenReady('step-a', 100)).toBe(true);
});

test('whenReady resolves true when registered before timeout', async () => {
  jest.useFakeTimers();
  const promise = onboardingTargetRegistry.whenReady('step-a', 1000);
  setTimeout(
    () => onboardingTargetRegistry.register('step-a', makeRef()),
    200,
  );
  jest.advanceTimersByTime(200);
  expect(await promise).toBe(true);
});

test('whenReady resolves false on timeout', async () => {
  jest.useFakeTimers();
  const promise = onboardingTargetRegistry.whenReady('step-a', 100);
  jest.advanceTimersByTime(200);
  expect(await promise).toBe(false);
});

test('registerAction and triggerAction invoke callback', () => {
  const cb = jest.fn();
  onboardingTargetRegistry.registerAction('step-a', cb);
  onboardingTargetRegistry.triggerAction('step-a');
  expect(cb).toHaveBeenCalledTimes(1);
  onboardingTargetRegistry.unregisterAction('step-a');
});

test('unregisterAction removes callback so triggerAction does not call it', () => {
  const cb = jest.fn();
  onboardingTargetRegistry.registerAction('step-a', cb);
  onboardingTargetRegistry.unregisterAction('step-a');
  onboardingTargetRegistry.triggerAction('step-a');
  expect(cb).not.toHaveBeenCalled();
});

test('triggerAction on unknown step is a no-op', () => {
  expect(() => onboardingTargetRegistry.triggerAction('unknown-step')).not.toThrow();
});
