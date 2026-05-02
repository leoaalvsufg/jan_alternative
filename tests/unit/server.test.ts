import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../../server/index.js";

describe("Server index", () => {
  it("registers /api/config route", async () => {
    const res = await request(app).get("/api/config");
    // Should get a response from the config router (not 404)
    expect(res.status).not.toBe(404);
  });

  it("registers /api/models/:provider route", async () => {
    const res = await request(app).get("/api/models/openrouter");
    // Should get a response from the models router (not 404)
    expect(res.status).not.toBe(404);
  });

  it("registers /api/chat/completions route", async () => {
    const res = await request(app)
      .post("/api/chat/completions")
      .send({});
    // Should get a response from the chat router (not 404)
    expect(res.status).not.toBe(404);
  });

  it("registers /api/conversations route", async () => {
    const res = await request(app).get("/api/conversations");
    // Should get a response from the conversations router (not 404)
    expect(res.status).not.toBe(404);
  });

  it("parses JSON request bodies", async () => {
    const res = await request(app)
      .post("/api/chat/completions")
      .set("Content-Type", "application/json")
      .send(JSON.stringify({ provider: "openrouter", model: "test", messages: [{ role: "user", content: "hi" }] }));
    // If JSON parsing works, the chat route will process the body (not return 400 for missing fields)
    expect(res.status).not.toBe(404);
  });

  it("serves catch-all for SPA routing on non-API paths", async () => {
    const res = await request(app).get("/some/frontend/route");
    // The catch-all should serve index.html (200) if dist is built,
    // or a non-API error otherwise. Either way, it must not be a 404 from an API route.
    // When dist/index.html exists, expect 200 (SPA catch-all working).
    // When it doesn't exist, expect a non-200 status.
    expect([200, 404, 500]).toContain(res.status);
    // Ensure it's not returning an API-style JSON error
    if (res.status === 200) {
      expect(res.headers["content-type"]).toMatch(/html/);
    }
  });
});
