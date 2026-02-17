/**
 * Shared logging utility that allows different apps (web, mobile) to register
 * their own error and event reporters (Sentry, PostHog, etc.).
 */

export type LogLevel = "info" | "warn" | "error" | "debug";

import { LogContext } from "./log-context";

export type ErrorReporter = (error: Error, context?: LogContext) => void;
export type EventReporter = (name: string, properties?: LogContext) => void;

class Logger {
  private errorReporters: ErrorReporter[] = [];
  private eventReporters: EventReporter[] = [];

  /**
   * Register a new error reporter (e.g., Sentry.captureException)
   */
  addErrorReporter(reporter: ErrorReporter) {
    this.errorReporters.push(reporter);
  }

  /**
   * Register a new event reporter (e.g., posthog.capture)
   */
  addEventReporter(reporter: EventReporter) {
    this.eventReporters.push(reporter);
  }

  /**
   * Log an error and report it to all registered error reporters.
   */
  error(error: Error | string, context?: LogContext) {
    const errorObj = typeof error === "string" ? new Error(error) : error;

    if (process.env.NODE_ENV !== "production") {
      console.error(`[ERROR] ${errorObj.message}`, context || "");
    }

    this.errorReporters.forEach((reporter) => {
      try {
        reporter(errorObj, context);
      } catch (e) {
        console.error("Failure in error reporter:", e);
      }
    });
  }

  /**
   * Log a warning.
   */
  warn(message: string, context?: LogContext) {
    if (process.env.NODE_ENV !== "production") {
      console.warn(`[WARN] ${message}`, context || "");
    }
  }

  /**
   * Log info and optionally report as an event.
   */
  info(message: string, context?: LogContext, reportAsEvent = false) {
    if (process.env.NODE_ENV !== "production") {
      console.log(`[INFO] ${message}`, context || "");
    }

    if (reportAsEvent) {
      this.eventReporters.forEach((reporter) => {
        try {
          reporter(message, context);
        } catch (e) {
          console.error("Failure in event reporter:", e);
        }
      });
    }
  }

  /**
   * Specifically capture an event (e.g., user action).
   */
  event(name: string, properties?: LogContext) {
    this.eventReporters.forEach((reporter) => {
      try {
        reporter(name, properties);
      } catch (e) {
        console.error("Failure in event reporter:", e);
      }
    });
  }
}

export const logger = new Logger();
