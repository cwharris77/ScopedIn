import {
  analyzeTaskPerformance,
  extractTasks,
  fetchLatestTaskAnalysis,
  suggestTask,
  type AIAnalysis,
  type ExtractedTask,
  type SuggestTaskResponse,
} from "@shared/services/llm/service";
import { describe, expect, it, vi } from "vitest";
import { mockSupabaseClient } from "../../../../helpers/mocks";

describe("analyzeTaskPerformance", () => {
  it("returns data with null errorCode on success", async () => {
    const raw = {
      summary: "Good performance",
      insights: ["Insight 1"],
      recommendations: ["Rec 1"],
    };
    const expected: AIAnalysis = { ...raw, has_patterns: false };

    const client = mockSupabaseClient();
    client.functions.invoke.mockResolvedValue({ data: raw, error: null });

    const result = await analyzeTaskPerformance(client);
    expect(result.data).toEqual(expected);
    expect(result.errorCode).toBeNull();
    expect(client.functions.invoke).toHaveBeenCalledWith("analyze-tasks");
  });

  it("preserves regen_available_at from server response", async () => {
    const regenAt = new Date(Date.now() + 3600000).toISOString();
    const raw = {
      summary: "Analysis",
      insights: ["I1"],
      recommendations: ["R1"],
      regen_available_at: regenAt,
    };

    const client = mockSupabaseClient();
    client.functions.invoke.mockResolvedValue({ data: raw, error: null });

    const result = await analyzeTaskPerformance(client);
    expect(result.data?.regen_available_at).toBe(regenAt);
    expect(result.data?.has_patterns).toBe(false);
  });

  it("omits regen_available_at when not in server response", async () => {
    const raw = {
      summary: "Analysis",
      insights: [],
      recommendations: [],
    };

    const client = mockSupabaseClient();
    client.functions.invoke.mockResolvedValue({ data: raw, error: null });

    const result = await analyzeTaskPerformance(client);
    expect(result.data).not.toHaveProperty("regen_available_at");
  });

  it("returns UNKNOWN errorCode on generic edge function error", async () => {
    const client = mockSupabaseClient();
    client.functions.invoke.mockResolvedValue({
      data: null,
      error: { message: "Internal error", status: 500 },
    });

    const result = await analyzeTaskPerformance(client);
    expect(result.data).toBeNull();
    expect(result.errorCode).toBe("UNKNOWN");
  });

  it("extracts error_type from error response body", async () => {
    const client = mockSupabaseClient();
    client.functions.invoke.mockResolvedValue({
      data: null,
      error: {
        message: "Too many requests",
        context: { json: async () => ({ error_type: "SERVICE_UNAVAILABLE" }) },
      },
    });

    const result = await analyzeTaskPerformance(client);
    expect(result.data).toBeNull();
    expect(result.errorCode).toBe("SERVICE_UNAVAILABLE");
  });

  it("returns UNKNOWN errorCode on network error", async () => {
    const client = mockSupabaseClient();
    client.functions.invoke.mockRejectedValue(new Error("Network failure"));

    const result = await analyzeTaskPerformance(client);
    expect(result.data).toBeNull();
    expect(result.errorCode).toBe("UNKNOWN");
  });

  it("passes force_regen in body when forceRegen is true", async () => {
    const raw = {
      summary: "Fresh analysis",
      insights: ["New insight"],
      recommendations: ["New rec"],
    };
    const expected: AIAnalysis = { ...raw, has_patterns: false };

    const client = mockSupabaseClient();
    client.functions.invoke.mockResolvedValue({ data: raw, error: null });

    const result = await analyzeTaskPerformance(client, 60000, true);
    expect(result.data).toEqual(expected);
    expect(result.errorCode).toBeNull();
    expect(client.functions.invoke).toHaveBeenCalledWith("analyze-tasks", {
      body: { force_regen: true },
    });
  });

  it("returns SERVICE_UNAVAILABLE errorCode on timeout", async () => {
    vi.useFakeTimers();

    const client = mockSupabaseClient();
    client.functions.invoke.mockImplementation(
      () => new Promise(() => {}) // never resolves
    );

    const promise = analyzeTaskPerformance(client, 100);
    vi.advanceTimersByTime(150);

    const result = await promise;
    expect(result.data).toBeNull();
    expect(result.errorCode).toBe("SERVICE_UNAVAILABLE");

    vi.useRealTimers();
  });
});

describe("fetchLatestTaskAnalysis", () => {
  it("returns AIAnalysis when latest exists", async () => {
    const stored = {
      summary: "Cached summary",
      insights: ["Cached insight"],
      recommendations: ["Cached rec"],
    };
    const chain = {
      select: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: { analysis: stored }, error: null }),
    };
    const client = { from: vi.fn().mockReturnValue(chain) };

    const result = await fetchLatestTaskAnalysis(client);
    expect(result).toEqual({ ...stored, has_patterns: false });
    expect(client.from).toHaveBeenCalledWith("task_analyses");
    expect(chain.select).toHaveBeenCalledWith("analysis");
    expect(chain.order).toHaveBeenCalledWith("created_at", { ascending: false });
    expect(chain.limit).toHaveBeenCalledWith(1);
  });

  it("returns null when no analysis exists", async () => {
    const chain = {
      select: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
    };
    const client = { from: vi.fn().mockReturnValue(chain) };

    const result = await fetchLatestTaskAnalysis(client);
    expect(result).toBeNull();
  });

  it("returns null when analysis has invalid shape", async () => {
    const chain = {
      select: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: { analysis: { insights: [] } },
        error: null,
      }),
    };
    const client = { from: vi.fn().mockReturnValue(chain) };

    const result = await fetchLatestTaskAnalysis(client);
    expect(result).toBeNull();
  });
});

describe("extractTasks", () => {
  const sampleTask: ExtractedTask = {
    name: "Write unit tests",
    description: "Cover the new extraction service",
    priority: "medium",
    estimated_minutes: 45,
    due_date: null,
  };

  it("returns tasks on success", async () => {
    const client = mockSupabaseClient();
    client.functions.invoke.mockResolvedValue({
      data: { tasks: [sampleTask] },
      error: null,
    });

    const result = await extractTasks(client, "Write unit tests for the service");
    expect(result.tasks).toEqual([sampleTask]);
    expect(result.isUpgradeRequired).toBe(false);
    expect(client.functions.invoke).toHaveBeenCalledWith("extract-tasks", {
      body: expect.objectContaining({
        text: "Write unit tests for the service",
        today: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      }),
    });
  });

  it("returns isUpgradeRequired true on UPGRADE_REQUIRED error_type", async () => {
    const client = mockSupabaseClient();
    client.functions.invoke.mockResolvedValue({
      data: null,
      error: {
        message: "Forbidden",
        context: { json: async () => ({ error_type: "UPGRADE_REQUIRED" }) },
      },
    });

    const result = await extractTasks(client, "some text");
    expect(result.tasks).toBeNull();
    expect(result.isUpgradeRequired).toBe(true);
  });

  it("returns null tasks with errorDetail on generic edge function error", async () => {
    const client = mockSupabaseClient();
    client.functions.invoke.mockResolvedValue({
      data: null,
      error: { message: "Internal error" },
    });

    const result = await extractTasks(client, "some text");
    expect(result.tasks).toBeNull();
    expect(result.isUpgradeRequired).toBe(false);
    expect(result.errorDetail).toBe("Internal error");
  });

  it("returns null tasks when data.tasks is not an array", async () => {
    const client = mockSupabaseClient();
    client.functions.invoke.mockResolvedValue({
      data: { tasks: "not-an-array" },
      error: null,
    });

    const result = await extractTasks(client, "some text");
    expect(result.tasks).toBeNull();
    expect(result.isUpgradeRequired).toBe(false);
    expect(result.errorDetail).toBe("Unexpected response shape");
  });

  it("handles error.context.json parse failure gracefully", async () => {
    const client = mockSupabaseClient();
    client.functions.invoke.mockResolvedValue({
      data: null,
      error: {
        message: "Service unavailable",
        context: { json: async () => { throw new Error("parse error"); } },
      },
    });

    const result = await extractTasks(client, "some text");
    expect(result.tasks).toBeNull();
    expect(result.isUpgradeRequired).toBe(false);
    expect(result.errorDetail).toBe("Service unavailable");
  });
});

describe("suggestTask", () => {
  it("returns suggestion on success", async () => {
    const raw: SuggestTaskResponse = {
      estimatedMinutes: 30,
      suggestedTags: ["backend"],
      suggestedProject: "ScopedIn",
      confidence: "high",
    };
    const client = mockSupabaseClient();
    client.functions.invoke.mockResolvedValue({ data: raw, error: null });

    const result = await suggestTask(client, "Fix login bug");
    expect(result.data).toEqual(raw);
    expect(result.isRateLimited).toBe(false);
    expect(client.functions.invoke).toHaveBeenCalledWith("suggest-task", {
      body: { title: "Fix login bug" },
    });
  });

  it("returns isRateLimited true on RATE_LIMITED error_type", async () => {
    const client = mockSupabaseClient();
    client.functions.invoke.mockResolvedValue({
      data: null,
      error: {
        message: "Too many requests",
        context: { json: async () => ({ error_type: "RATE_LIMITED" }) },
      },
    });

    const result = await suggestTask(client, "Write tests");
    expect(result.data).toBeNull();
    expect(result.isRateLimited).toBe(true);
  });

  it("returns null data when edge function returns null (200 + null body)", async () => {
    const client = mockSupabaseClient();
    client.functions.invoke.mockResolvedValue({ data: null, error: null });

    const result = await suggestTask(client, "Write tests");
    expect(result.data).toBeNull();
    expect(result.isRateLimited).toBe(false);
    expect(result.errorDetail).toBeUndefined();
  });

  it("returns null data on generic error", async () => {
    const client = mockSupabaseClient();
    client.functions.invoke.mockResolvedValue({
      data: null,
      error: { message: "Internal error" },
    });

    const result = await suggestTask(client, "Write tests");
    expect(result.data).toBeNull();
    expect(result.isRateLimited).toBe(false);
    expect(result.errorDetail).toBe("Internal error");
  });
});
