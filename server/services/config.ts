import { promises as fs } from "fs";
import path from "path";
import { AppConfig, ProviderConfig, ProviderType } from "../types.js";

const DATA_DIR = path.resolve("data");
const CONFIG_FILE = path.join(DATA_DIR, "config.json");

const DEFAULT_CONFIG: AppConfig = {
  openrouter: {},
  ollama: {
    baseUrl: "http://localhost:11434",
  },
};

/**
 * Ensures the data directory exists, creating it if necessary.
 */
async function ensureDataDir(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

/**
 * Reads the raw config from disk. Returns the default config if the file
 * doesn't exist yet.
 */
async function readRawConfig(): Promise<AppConfig> {
  try {
    const data = await fs.readFile(CONFIG_FILE, "utf-8");
    return JSON.parse(data) as AppConfig;
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

/**
 * Writes the full config object to disk.
 */
async function writeConfig(config: AppConfig): Promise<void> {
  await ensureDataDir();
  await fs.writeFile(CONFIG_FILE, JSON.stringify(config, null, 2), "utf-8");
}

/**
 * Returns a public-safe version of the configuration.
 * API key values are replaced with a boolean `apiKeyConfigured` flag so that
 * the actual secrets are never sent to the frontend.
 */
export async function getConfig(): Promise<{
  openrouter: { apiKeyConfigured: boolean };
  ollama: { baseUrl: string; apiKeyConfigured: boolean };
}> {
  const config = await readRawConfig();

  return {
    openrouter: {
      apiKeyConfigured: Boolean(config.openrouter?.apiKey),
    },
    ollama: {
      baseUrl: config.ollama?.baseUrl || DEFAULT_CONFIG.ollama.baseUrl!,
      apiKeyConfigured: Boolean(config.ollama?.apiKey),
    },
  };
}

/**
 * Returns the full provider configuration (including the API key).
 * This should only be used server-side, never exposed to the client.
 */
export async function getProviderConfig(
  provider: ProviderType
): Promise<ProviderConfig> {
  const config = await readRawConfig();
  return config[provider] ?? {};
}

/**
 * Merges the supplied partial config into the existing provider config and
 * persists the result to disk.
 */
export async function updateProviderConfig(
  provider: ProviderType,
  update: Partial<ProviderConfig>
): Promise<void> {
  const config = await readRawConfig();
  config[provider] = { ...config[provider], ...update };
  await writeConfig(config);
}

/**
 * Convenience helper that returns the stored API key for a provider, or null
 * if none has been configured.
 */
export async function getApiKey(
  provider: ProviderType
): Promise<string | null> {
  const providerConfig = await getProviderConfig(provider);
  return providerConfig.apiKey && providerConfig.apiKey.length > 0
    ? providerConfig.apiKey
    : null;
}
