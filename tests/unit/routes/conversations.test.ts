import { describe, it, expect, beforeEach, vi } from "vitest";
import express from "express";
import request from "supertest";
import conversationsRouter from "../../../server/routes/conversations.js";

// Mock the conversation service so we don't hit the filesystem
vi.mock("../../../server/services/conversations.js", () => ({
  listConversations: vi.fn(),
  getConversation: vi.fn(),
  createConversation: vi.fn(),
  updateConversation: vi.fn(),
  deleteConversation: vi.fn(),
}));

import {
  listConversations,
  getConversation,
  createConversation,
  updateConversation,
  deleteConversation,
} from "../../../server/services/conversations.js";

const mockedListConversations = vi.mocked(listConversations);
const mockedGetConversation = vi.mocked(getConversation);
const mockedCreateConversation = vi.mocked(createConversation);
const mockedUpdateConversation = vi.mocked(updateConversation);
const mockedDeleteConversation = vi.mocked(deleteConversation);

/**
 * Creates a minimal Express app with JSON parsing and the conversations router mounted.
 */
function createApp() {
  const app = express();
  app.use(express.json());
  app.use("/api/conversations", conversationsRouter);
  return app;
}

describe("Conversations Routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ---------- GET /api/conversations ----------

  describe("GET /api/conversations", () => {
    it("returns list of conversation metadata", async () => {
      mockedListConversations.mockResolvedValue([
        {
          id: "conv-1",
          title: "First conversation",
          model: "openai/gpt-4o",
          provider: "openrouter",
          updatedAt: "2024-01-15T10:30:00.000Z",
        },
        {
          id: "conv-2",
          title: "Second conversation",
          model: "llama3.2",
          provider: "ollama",
          updatedAt: "2024-01-14T09:00:00.000Z",
        },
      ]);

      const app = createApp();
      const res = await request(app).get("/api/conversations");

      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(2);
      expect(res.body[0].id).toBe("conv-1");
      expect(res.body[1].id).toBe("conv-2");
    });

    it("returns empty array when no conversations exist", async () => {
      mockedListConversations.mockResolvedValue([]);

      const app = createApp();
      const res = await request(app).get("/api/conversations");

      expect(res.status).toBe(200);
      expect(res.body).toEqual([]);
    });

    it("returns 500 on unexpected error", async () => {
      mockedListConversations.mockRejectedValue(new Error("Disk failure"));

      const app = createApp();
      const res = await request(app).get("/api/conversations");

      expect(res.status).toBe(500);
      expect(res.body.error).toBe("Erro interno");
    });
  });

  // ---------- POST /api/conversations ----------

  describe("POST /api/conversations", () => {
    it("creates a new conversation and returns 201", async () => {
      const newConversation = {
        id: "new-conv-id",
        title: "Nova conversa",
        model: "",
        provider: "openrouter" as const,
        messages: [],
        createdAt: "2024-01-15T12:00:00.000Z",
        updatedAt: "2024-01-15T12:00:00.000Z",
      };
      mockedCreateConversation.mockResolvedValue(newConversation);

      const app = createApp();
      const res = await request(app).post("/api/conversations");

      expect(res.status).toBe(201);
      expect(res.body.id).toBe("new-conv-id");
      expect(res.body.title).toBe("Nova conversa");
      expect(res.body.messages).toEqual([]);
    });

    it("returns 500 on unexpected error", async () => {
      mockedCreateConversation.mockRejectedValue(new Error("Disk failure"));

      const app = createApp();
      const res = await request(app).post("/api/conversations");

      expect(res.status).toBe(500);
      expect(res.body.error).toBe("Erro interno");
    });
  });

  // ---------- GET /api/conversations/:id ----------

  describe("GET /api/conversations/:id", () => {
    it("returns a full conversation with messages", async () => {
      const conversation = {
        id: "conv-1",
        title: "Como funciona a fotossíntese?",
        model: "openai/gpt-4o",
        provider: "openrouter" as const,
        messages: [
          {
            id: "msg-1",
            role: "user" as const,
            content: "Como funciona a fotossíntese?",
            timestamp: "2024-01-15T10:30:00.000Z",
          },
          {
            id: "msg-2",
            role: "assistant" as const,
            content: "A fotossíntese é o processo...",
            timestamp: "2024-01-15T10:30:05.000Z",
          },
        ],
        createdAt: "2024-01-15T10:30:00.000Z",
        updatedAt: "2024-01-15T10:30:05.000Z",
      };
      mockedGetConversation.mockResolvedValue(conversation);

      const app = createApp();
      const res = await request(app).get("/api/conversations/conv-1");

      expect(res.status).toBe(200);
      expect(res.body.id).toBe("conv-1");
      expect(res.body.messages).toHaveLength(2);
      expect(res.body.messages[0].role).toBe("user");
      expect(res.body.messages[1].role).toBe("assistant");
      expect(mockedGetConversation).toHaveBeenCalledWith("conv-1");
    });

    it("returns 404 when conversation does not exist", async () => {
      mockedGetConversation.mockRejectedValue(
        new Error("Conversa não encontrada: nonexistent-id")
      );

      const app = createApp();
      const res = await request(app).get("/api/conversations/nonexistent-id");

      expect(res.status).toBe(404);
      expect(res.body.error).toBe("Conversa não encontrada");
    });

    it("returns 500 on unexpected error", async () => {
      mockedGetConversation.mockRejectedValue(new Error("Disk failure"));

      const app = createApp();
      const res = await request(app).get("/api/conversations/conv-1");

      expect(res.status).toBe(500);
      expect(res.body.error).toBe("Erro interno");
    });
  });

  // ---------- PUT /api/conversations/:id ----------

  describe("PUT /api/conversations/:id", () => {
    it("updates a conversation with new messages", async () => {
      const updatedConversation = {
        id: "conv-1",
        title: "Como funciona a fotossíntese?",
        model: "openai/gpt-4o",
        provider: "openrouter" as const,
        messages: [
          {
            id: "msg-1",
            role: "user" as const,
            content: "Como funciona a fotossíntese?",
            timestamp: "2024-01-15T10:30:00.000Z",
          },
        ],
        createdAt: "2024-01-15T10:30:00.000Z",
        updatedAt: "2024-01-15T10:31:00.000Z",
      };
      mockedUpdateConversation.mockResolvedValue(updatedConversation);

      const app = createApp();
      const res = await request(app)
        .put("/api/conversations/conv-1")
        .send({
          messages: [
            {
              id: "msg-1",
              role: "user",
              content: "Como funciona a fotossíntese?",
              timestamp: "2024-01-15T10:30:00.000Z",
            },
          ],
        });

      expect(res.status).toBe(200);
      expect(res.body.id).toBe("conv-1");
      expect(res.body.messages).toHaveLength(1);
      expect(mockedUpdateConversation).toHaveBeenCalledWith("conv-1", {
        messages: [
          {
            id: "msg-1",
            role: "user",
            content: "Como funciona a fotossíntese?",
            timestamp: "2024-01-15T10:30:00.000Z",
          },
        ],
      });
    });

    it("updates a conversation model and provider", async () => {
      const updatedConversation = {
        id: "conv-1",
        title: "Nova conversa",
        model: "llama3.2",
        provider: "ollama" as const,
        messages: [],
        createdAt: "2024-01-15T10:30:00.000Z",
        updatedAt: "2024-01-15T10:31:00.000Z",
      };
      mockedUpdateConversation.mockResolvedValue(updatedConversation);

      const app = createApp();
      const res = await request(app)
        .put("/api/conversations/conv-1")
        .send({ model: "llama3.2", provider: "ollama" });

      expect(res.status).toBe(200);
      expect(res.body.model).toBe("llama3.2");
      expect(res.body.provider).toBe("ollama");
    });

    it("returns 404 when conversation does not exist", async () => {
      mockedUpdateConversation.mockRejectedValue(
        new Error("Conversa não encontrada: nonexistent-id")
      );

      const app = createApp();
      const res = await request(app)
        .put("/api/conversations/nonexistent-id")
        .send({ model: "gpt-4o" });

      expect(res.status).toBe(404);
      expect(res.body.error).toBe("Conversa não encontrada");
    });

    it("returns 500 on unexpected error", async () => {
      mockedUpdateConversation.mockRejectedValue(new Error("Disk failure"));

      const app = createApp();
      const res = await request(app)
        .put("/api/conversations/conv-1")
        .send({ model: "gpt-4o" });

      expect(res.status).toBe(500);
      expect(res.body.error).toBe("Erro interno");
    });
  });

  // ---------- DELETE /api/conversations/:id ----------

  describe("DELETE /api/conversations/:id", () => {
    it("deletes a conversation and returns 204", async () => {
      mockedDeleteConversation.mockResolvedValue(undefined);

      const app = createApp();
      const res = await request(app).delete("/api/conversations/conv-1");

      expect(res.status).toBe(204);
      expect(res.body).toEqual({});
      expect(mockedDeleteConversation).toHaveBeenCalledWith("conv-1");
    });

    it("returns 404 when conversation does not exist", async () => {
      mockedDeleteConversation.mockRejectedValue(
        new Error("Conversa não encontrada: nonexistent-id")
      );

      const app = createApp();
      const res = await request(app).delete(
        "/api/conversations/nonexistent-id"
      );

      expect(res.status).toBe(404);
      expect(res.body.error).toBe("Conversa não encontrada");
    });

    it("returns 500 on unexpected error", async () => {
      mockedDeleteConversation.mockRejectedValue(new Error("Disk failure"));

      const app = createApp();
      const res = await request(app).delete("/api/conversations/conv-1");

      expect(res.status).toBe(500);
      expect(res.body.error).toBe("Erro interno");
    });
  });
});
