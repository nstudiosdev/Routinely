import { SELF } from "cloudflare:test";
import { describe, expect, it } from "vitest";

// The Flutter dev server runs on an arbitrary localhost port; the worker must
// echo any localhost origin back so the browser app can talk to it.
const DEV_ORIGIN = "http://localhost:12345";

describe("CORS", () => {
  it("preflight: OPTIONS /api/tasks from a localhost origin → 204 with CORS headers", async () => {
    const response = await SELF.fetch("https://example.com/api/tasks", {
      method: "OPTIONS",
      headers: { Origin: DEV_ORIGIN },
    });

    expect(response.status).toBe(204);
    expect(response.headers.get("access-control-allow-origin")).toBe(DEV_ORIGIN);
    expect(response.headers.get("access-control-allow-headers")).toBe(
      "Authorization, Content-Type",
    );
    expect(response.headers.get("access-control-allow-methods")).toBe(
      "GET,POST,PUT,PATCH,DELETE,OPTIONS",
    );
  });

  it("actual: GET /api/tasks from a localhost origin carries the origin header", async () => {
    const response = await SELF.fetch("https://example.com/api/tasks", {
      headers: { Origin: DEV_ORIGIN },
    });

    expect(response.headers.get("access-control-allow-origin")).toBe(DEV_ORIGIN);
  });

  it("unknown origin gets no access-control-allow-origin (actual and preflight)", async () => {
    const actual = await SELF.fetch("https://example.com/api/tasks", {
      headers: { Origin: "https://evil.example" },
    });
    expect(actual.headers.get("access-control-allow-origin")).toBeNull();

    const preflight = await SELF.fetch("https://example.com/api/tasks", {
      method: "OPTIONS",
      headers: { Origin: "https://evil.example" },
    });
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get("access-control-allow-origin")).toBeNull();
  });
});
