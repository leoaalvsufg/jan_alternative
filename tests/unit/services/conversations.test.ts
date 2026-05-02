import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { promises as fs } from "fs";
import path from "path";
import {
  listConversations,
  getConversation,
  createConversation,
  updateConversation,
  deleteConversation,
  deriveTitle,
} from "../../../server/services/conversations.js";

const DATA_DIR = path.resolve("data");
const CONVERSATIONS_DIR = path.join(DATA_DIR, "conversations");

/**
 * Helper: remove the conversations directory so each test starts fresh.
 */
async function cleanUp() {
  try {
    await fs.rm(CONVERSATIONS_DIR, { recursive: true, force: true });
  } catch {
    // ignore if it doesn't exist
  }
}

describe("ConversationService", () => {
  beforeEach(cleanUp);
  afterEach(cleanUp);

  // ---------- deriveTitle ----------

  describe("deriveTitle()", () => {
    it("returns the full string when 50 characters or fewer", () => {
      const input = "Hello, how are you?";
      expect(deriveTitle(input)).toBe(input);
    });

    it("returns exactly 50 characters for a string of exactly 50 chars", () => {
      const input = "A".repeat(50);
      expect(deriveTitle(input)).toBe(input);
      expect(deriveTitle(input).length).toBe(50);
    });

    it("truncates to 50 characters for longer strings", () => {
      const input = "A".repeat(100);
      const result = deriveTitle(input);
      expect(result.length).toBe(50);
      expect(result).toBe("A".repeat(50));
    });

    it("returns empty string for empty input", () => {
      expect(deriveTitle("")).toBe("");
    });

    it("is a prefix of the original string", () => {
      const input = "Como funciona a fotossíntese nas plantas aquáticas de água doce?";
      const result = deriveTitle(input);
      expect(input.startsWith(result)).toBe(true);
    });
  });

  // ---------- createConversation ----------

  describe("createConversation()", () => {
    it("creates a new conversation with a valid UUID", async () => {
      const conv = await createConversation();
      expect(conv.id).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
      );
    });

    it("creates a conversation with default values", async () => {
      const conv = await createConversation();
      expect(conv.title).toBe("Nova conversa");
      expect(conv.model).toBe("");
      expect(conv.provider).toBe("openrouter");
      expect(conv.messages).toEqual([]);
    });

    it("sets createdAt and updatedAt to ISO timestamps", async () => {
      const before = new Date().toISOString();
      const conv = await createConversation();
      const after = new Date().toISOString();

      expect(conv.createdAt).toBeTruthy();
      expect(conv.updatedAt).toBeTruthy();
      expect(conv.createdAt >= before).toBe(true);
      expect(conv.createdAt <= after).toBe(true);
    });

    it("persists the conversation to a JSON file", async () => {
      const conv = await createConversation();
      const filePath = path.join(CONVERSATIONS_DIR, `${conv.id}.json`);
      const exists = await fs
        .access(filePath)
        .then(() => true)
        .catch(() => false);
      expect(exists).toBe(true);
    });
  });

  // ---------- getConversation ----------

  describe("getConversation()", () => {
    it("returns a previously created conversation", async () => {
      const created = await createConversation();
      const fetched = await getConversation(created.id);
      expect(fetched.id).toBe(created.id);
      expect(fetched.title).toBe(created.title);
      expect(fetched.messages).toEqual(created.messages);
    });

    it("throws for a non-existent conversation ID", async () => {
      await expect(
        getConversation("non-existent-id")
      ).rejects.toThrow("Conversa não encontrada");
    });
  });

  // ---------- updateConversation ----------

  describe("updateConversation()", () => {
    it("updates the model and provider", async () => {
      const conv = await createConversation();
      const updated = await updateConversation(conv.id, {
        model: "openai/gpt-4o",
        provider: "openrouter",
      });
      expect(updated.model).toBe("openai/gpt-4o");
      expect(updated.provider).toBe("openrouter");
    });

    it("derives title from the first user message", async () => {
      const conv = await createConversation();
      const updated = await updateConversation(conv.id, {
        messages: [
          {
            id: "msg-1",
            role: "user",
            content: "Como funciona a fotossíntese?",
            timestamp: new Date().toISOString(),
          },
        ],
      });
      expect(updated.title).toBe("Como funciona a fotossíntese?");
    });

    it("truncates title to 50 characters from a long first message", async () => {
      const conv = await createConversation();
      const longMessage = "A".repeat(100);
      const updated = await updateConversation(conv.id, {
        messages: [
          {
            id: "msg-1",
            role: "user",
            content: longMessage,
            timestamp: new Date().toISOString(),
          },
        ],
      });
      expect(updated.title.length).toBe(50);
    });

    it("preserves immutable fields (id, createdAt)", async () => {
      const conv = await createConversation();
      const updated = await updateConversation(conv.id, {
        id: "hacked-id" as any,
        createdAt: "2000-01-01T00:00:00.000Z",
      });
      expect(updated.id).toBe(conv.id);
      expect(updated.createdAt).toBe(conv.createdAt);
    });

    it("updates the updatedAt timestamp", async () => {
      const conv = await createConversation();
      // Small delay to ensure different timestamp
      await new Promise((r) => setTimeout(r, 10));
      const updated = await updateConversation(conv.id, {
        model: "llama3.2",
      });
      expect(new Date(updated.updatedAt).getTime()).toBeGreaterThanOrEqual(
        new Date(conv.updatedAt).getTime()
      );
    });

    it("throws for a non-existent conversation ID", async () => {
      await expect(
        updateConversation("non-existent-id", { model: "test" })
      ).rejects.toThrow("Conversa não encontrada");
    });
  });

  // ---------- deleteConversation ----------

  describe("deleteConversation()", () => {
    it("removes the conversation file from disk", async () => {
      const conv = await createConversation();
      await deleteConversation(conv.id);

      const filePath = path.join(CONVERSATIONS_DIR, `${conv.id}.json`);
      const exists = await fs
        .access(filePath)
        .then(() => true)
        .catch(() => false);
      expect(exists).toBe(false);
    });

    it("makes the conversation unavailable via getConversation", async () => {
      const conv = await createConversation();
      await deleteConversation(conv.id);

      await expect(getConversation(conv.id)).rejects.toThrow(
        "Conversa não encontrada"
      );
    });

    it("removes the conversation from the listing", async () => {
      const conv = await createConversation();
      await deleteConversation(conv.id);

      const list = await listConversations();
      expect(list.find((c) => c.id === conv.id)).toBeUndefined();
    });

    it("throws for a non-existent conversation ID", async () => {
      await expect(
        deleteConversation("non-existent-id")
      ).rejects.toThrow("Conversa não encontrada");
    });
  });

  // ---------- listConversations ----------

  describe("listConversations()", () => {
    it("returns empty array when no conversations exist", async () => {
      const list = await listConversations();
      expect(list).toEqual([]);
    });

    it("returns metadata without messages", async () => {
      const conv = await createConversation();
      const list = await listConversations();

      expect(list).toHaveLength(1);
      expect(list[0].id).toBe(conv.id);
      expect(list[0].title).toBe(conv.title);
      expect(list[0]).not.toHaveProperty("messages");
      expect(list[0]).not.toHaveProperty("createdAt");
    });

    it("sorts conversations by updatedAt descending", async () => {
      const conv1 = await createConversation();
      await new Promise((r) => setTimeout(r, 15));
      const conv2 = await createConversation();
      await new Promise((r) => setTimeout(r, 15));
      const conv3 = await createConversation();

      const list = await listConversations();
      expect(list).toHaveLength(3);
      // Most recent first
      expect(list[0].id).toBe(conv3.id);
      expect(list[1].id).toBe(conv2.id);
      expect(list[2].id).toBe(conv1.id);
    });

    it("reflects updated order after a conversation is updated", async () => {
      const conv1 = await createConversation();
      await new Promise((r) => setTimeout(r, 15));
      const conv2 = await createConversation();

      // Update conv1 so it becomes more recent
      await new Promise((r) => setTimeout(r, 15));
      await updateConversation(conv1.id, { model: "updated-model" });

      const list = await listConversations();
      expect(list[0].id).toBe(conv1.id);
      expect(list[1].id).toBe(conv2.id);
    });
  });
});
