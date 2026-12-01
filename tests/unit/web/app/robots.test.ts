const mockHost = vi.fn<() => string | null>();

vi.mock("next/headers", () => ({
  headers: async () => ({
    get: (name: string) => (name === "host" ? mockHost() : null),
  }),
}));

import robots from "@/app/robots";

describe("robots", () => {
  it("disallows all crawling on the demo domain", async () => {
    mockHost.mockReturnValue("demo.scopedin.app");

    const result = await robots();
    expect(result.rules).toEqual({ userAgent: "*", disallow: "/" });
  });

  it("keeps the demo sign-in and task pages out of crawls on the main domain", async () => {
    mockHost.mockReturnValue("scopedin.app");

    const result = await robots();
    expect(result.rules).toEqual({
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/auth/callback", "/demo-start", "/tasks/"],
    });
  });
});
