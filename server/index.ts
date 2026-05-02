import express from "express";
import path from "path";
import { fileURLToPath } from "url";

import configRouter from "./routes/config.js";
import modelsRouter from "./routes/models.js";
import chatRouter from "./routes/chat.js";
import conversationsRouter from "./routes/conversations.js";

const app = express();
const PORT = 8090;

// Resolve __dirname for ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Middleware
app.use(express.json());

// API routes
app.use("/api/config", configRouter);
app.use("/api/models", modelsRouter);
app.use("/api/chat", chatRouter);
app.use("/api/conversations", conversationsRouter);

// Serve static files from Vite build output
const distPath = path.resolve(__dirname, "..", "dist");
app.use(express.static(distPath));

// SPA catch-all: serve index.html for any non-API route
app.get("*", (_req, res) => {
  res.sendFile(path.join(distPath, "index.html"));
});

app.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
});

export default app;
