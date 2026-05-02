import { Router, Request, Response } from "express";
import {
  listConversations,
  getConversation,
  createConversation,
  updateConversation,
  deleteConversation,
} from "../services/conversations.js";

const router = Router();

/**
 * GET /api/conversations
 * Lists all conversations as metadata (without messages), sorted by updatedAt descending.
 */
router.get("/", async (_req: Request, res: Response) => {
  try {
    const conversations = await listConversations();
    res.json(conversations);
  } catch {
    res.status(500).json({ error: "Erro interno" });
  }
});

/**
 * POST /api/conversations
 * Creates a new empty conversation.
 */
router.post("/", async (_req: Request, res: Response) => {
  try {
    const conversation = await createConversation();
    res.status(201).json(conversation);
  } catch {
    res.status(500).json({ error: "Erro interno" });
  }
});

/**
 * GET /api/conversations/:id
 * Returns a full conversation with messages.
 */
router.get("/:id", async (req: Request, res: Response) => {
  try {
    const conversation = await getConversation(req.params.id as string);
    res.json(conversation);
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Erro desconhecido";
    if (message.includes("Conversa não encontrada")) {
      res.status(404).json({ error: "Conversa não encontrada" });
      return;
    }
    res.status(500).json({ error: "Erro interno" });
  }
});

/**
 * PUT /api/conversations/:id
 * Updates an existing conversation (e.g., adds messages).
 */
router.put("/:id", async (req: Request, res: Response) => {
  try {
    const conversation = await updateConversation(req.params.id as string, req.body);
    res.json(conversation);
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Erro desconhecido";
    if (message.includes("Conversa não encontrada")) {
      res.status(404).json({ error: "Conversa não encontrada" });
      return;
    }
    res.status(500).json({ error: "Erro interno" });
  }
});

/**
 * DELETE /api/conversations/:id
 * Removes a conversation.
 */
router.delete("/:id", async (req: Request, res: Response) => {
  try {
    await deleteConversation(req.params.id as string);
    res.status(204).send();
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Erro desconhecido";
    if (message.includes("Conversa não encontrada")) {
      res.status(404).json({ error: "Conversa não encontrada" });
      return;
    }
    res.status(500).json({ error: "Erro interno" });
  }
});

export default router;
