import { mockInvoke, mockSupabase } from "../../../mocks/supabaseMock";

jest.mock("@/lib/supabase", () => ({
  supabase: mockSupabase,
}));

jest.mock("@shared/utils", () => ({
  logger: {
    error: jest.fn(),
  },
}));

import { logger } from "@shared/utils";
import { AIAnalysis, analyzeTaskPerformance } from "@/services/geminiService";

beforeEach(() => {
  jest.clearAllMocks();
});

describe("analyzeTaskPerformance", () => {
  it("returns AIAnalysis on success", async () => {
    const mockData: AIAnalysis = {
      summary: "Great work!",
      insights: ["You finish tasks fast"],
      recommendations: ["Try harder tasks"],
    };
    mockInvoke.mockResolvedValue({ data: mockData, error: null });

    const result = await analyzeTaskPerformance();

    expect(mockInvoke).toHaveBeenCalledWith("analyze-tasks");
    expect(result).toEqual(mockData);
  });

  it("returns null and logs on edge function error", async () => {
    const err = new Error("Function failed");
    mockInvoke.mockResolvedValue({
      data: null,
      error: err,
    });

    const result = await analyzeTaskPerformance();

    expect(result).toBeNull();
    expect(logger.error).toHaveBeenCalledWith(err, {
      context: "gemini_edge_function",
    });
  });

  it("logs on error when response has error and optional detail in data", async () => {
    const err = new Error("429");
    mockInvoke.mockResolvedValue({
      data: { detail: "Rate limit exceeded" },
      error: err,
    });

    const result = await analyzeTaskPerformance();

    expect(result).toBeNull();
    expect(logger.error).toHaveBeenCalledWith(err, {
      context: "gemini_edge_function",
    });
  });

  it("returns null on network exception", async () => {
    const err = new Error("Network error");
    mockInvoke.mockRejectedValue(err);

    const result = await analyzeTaskPerformance();

    expect(result).toBeNull();
    expect(logger.error).toHaveBeenCalledWith(err, {
      context: "gemini_analysis",
    });
  });
});
