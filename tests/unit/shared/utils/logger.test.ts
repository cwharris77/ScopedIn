import { logger } from "@shared/utils";
import { beforeEach, describe, expect, it, vi } from "vitest";

describe("Logger", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should call error reporters when error is logged", () => {
    const reporter = vi.fn();
    logger.addErrorReporter(reporter);

    const testError = new Error("Test error");
    logger.error(testError, { foo: "bar" });

    expect(reporter).toHaveBeenCalledWith(testError, { foo: "bar" });
  });

  it("should call event reporters when event is logged", () => {
    const reporter = vi.fn();
    logger.addEventReporter(reporter);

    logger.event("test_event", { baz: "qux" });

    expect(reporter).toHaveBeenCalledWith("test_event", { baz: "qux" });
  });

  it("should call event reporters when info is logged with reportAsEvent", () => {
    const reporter = vi.fn();
    logger.addEventReporter(reporter);

    logger.info("Info message", { data: 123 }, true);

    expect(reporter).toHaveBeenCalledWith("Info message", { data: 123 });
  });

  it('should log warning via warn()', () => {
    const spy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    logger.warn('Test warning', { key: 'value' });
    expect(spy).toHaveBeenCalledWith('[WARN] Test warning', { key: 'value' });
    spy.mockRestore();
  });

  it("should not crash if a reporter throws an error", () => {
    const badReporter = vi.fn(() => {
      throw new Error("Explosion");
    });
    const goodReporter = vi.fn();

    logger.addErrorReporter(badReporter);
    logger.addErrorReporter(goodReporter);

    logger.error("Safe error");

    expect(badReporter).toHaveBeenCalled();
    expect(goodReporter).toHaveBeenCalled();
  });
});
