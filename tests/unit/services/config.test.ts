import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { promises as fs } from "fs";
import path from "path";
import {
  getConfig,
  getProviderConfig,
  updateProviderConfig,
  getApiKey,
} from "../../../server/services/config.js";

const DATA_DIR = path.resolve("data");
const CONFIG_FILE = path.join(DATA_DIR, "config.json");

/**
 * Helper: remove the config file (and data dir) so each test starts fresh.
 */
async function cleanUp() {
  try {
    await fs.rm(DATA_DIR, { recursive: true, force: true });
  } catch {
    // ignore if it doesn't exist
  }
}

describe("ConfigService", () => {
  beforeEach(cleanUp);
  afterEach(cleanUp);

  // ---------- getConfig ----------

  describe("getConfig()", () => {
    it("returns default public config when no config file exists", async () => {
      const config = await getConfig();

      expect(config.openrouter.apiKeyConfigured).toBe(false);
      expect(config.ollama.apiKeyConfigured).toBe(false);
      expect(config.ollama.baseUrl).toBe("http://localhost:11434");
    });

    it("returns apiKeyConfigured: true when a key is stored", async () => {
      await fs.mkdir(DATA_DIR, { recursive: true });
      await fs.writeFile(
        CONFIG_FILE,
        JSON.stringify({
          openrouter: { apiKey: "sk-or-test-key" },
          ollama: { baseUrl: "http://localhost:11434" },
        }),
        "utf-8"
      );

      const config = await getConfig();
      expect(config.openrouter.apiKeyConfigured).toBe(true);
      expect(config.ollama.apiKeyConfigured).toBe(false);
    });

    it("never exposes the raw API key value", async () => {
      const secretKey = "sk-or-super-secret-key-12345";
      await fs.mkdir(DATA_DIR, { recursive: true });
      await fs.writeFile(
        CONFIG_FILE,
        JSON.stringify({
          openrouter: { apiKey: secretKey },
          ollama: { baseUrl: "http://localhost:11434", apiKey: "ollama-key" },
        }),
        "utf-8"
      );

      const config = await getConfig();
      const serialized = JSON.stringify(config);

      expect(serialized).not.toContain(secretKey);
      expect(serialized).not.toContain("ollama-key");
      expect(config.openrouter).not.toHaveProperty("apiKey");
      expect(config.ollama).not.toHaveProperty("apiKey");
    });
  });

  // ---------- getProviderConfig ----------

  describe("getProviderConfig()", () => {
    it("returns empty object for unconfigured provider", async () => {
      const config = await getProviderConfig("openrouter");
      expect(config).toEqual({});
    });

    it("returns full provider config including apiKey", async () => {
      await fs.mkdir(DATA_DIR, { recursive: true });
      await fs.writeFile(
        CONFIG_FILE,
        JSON.stringify({
          openrouter: { apiKey: "sk-or-key" },
          ollama: { baseUrl: "http://localhost:11434" },
        }),
        "utf-8"
      );

      const config = await getProviderConfig("openrouter");
      expect(config.apiKey).toBe("sk-or-key");
    });
  });

  // ---------- updateProviderConfig ----------

  describe("updateProviderConfig()", () => {
    it("creates data directory and config file if they don't exist", async () => {
      await updateProviderConfig("openrouter", { apiKey: "new-key" });

      const exists = await fs
        .access(CONFIG_FILE)
        .then(() => true)
        .catch(() => false);
      expect(exists).toBe(true);
    });

    it("merges new values into existing config", async () => {
      await updateProviderConfig("ollama", {
        baseUrl: "http://my-ollama:11434",
      });
      await updateProviderConfig("ollama", { apiKey: "ollama-secret" });

      const config = await getProviderConfig("ollama");
      expect(config.baseUrl).toBe("http://my-ollama:11434");
      expect(config.apiKey).toBe("ollama-secret");
    });

    it("does not affect other providers when updating one", async () => {
      await updateProviderConfig("openrouter", { apiKey: "or-key" });
      await updateProviderConfig("ollama", {
        baseUrl: "http://custom:11434",
      });

      const orConfig = await getProviderConfig("openrouter");
      expect(orConfig.apiKey).toBe("or-key");
    });
  });

  // ---------- getApiKey ----------

  describe("getApiKey()", () => {
    it("returns null when no key is configured", async () => {
      const key = await getApiKey("openrouter");
      expect(key).toBeNull();
    });

    it("returns null for empty string key", async () => {
      await updateProviderConfig("openrouter", { apiKey: "" });
      const key = await getApiKey("openrouter");
      expect(key).toBeNull();
    });

    it("returns the key when configured", async () => {
      await updateProviderConfig("openrouter", { apiKey: "sk-or-real-key" });
      const key = await getApiKey("openrouter");
      expect(key).toBe("sk-or-real-key");
    });
  });
});
