// Cloudflare Workers AI pricing checked 2026-12-28.
// https://developers.cloudflare.com/workers-ai/platform/pricing/
export const CHAT_MODELS = [
  {
    id: "@cf/google/gemma-4-26b-a4b-it",
    name: "Gemma 4 26B",
    inputPrice: "0.100",
    outputPrice: "0.300"
  },
  {
    id: "@cf/qwen/qwen3.8-27b",
    name: "Qwen 3.8 27B",
    inputPrice: "0.450",
    outputPrice: "3.200"
  }
] as const;

export type ChatModelId = (typeof CHAT_MODELS)[number]["id"];

export const DEFAULT_CHAT_MODEL = CHAT_MODELS[0];
export const LOCAL_CHAT_MODEL = {
  id: "docker.io/ai/gemma4:E4B",
  name: "Local Gemma 4 E4B (Docker)"
} as const;
export type AvailableChatModelId = ChatModelId | typeof LOCAL_CHAT_MODEL.id;

export function getAvailableChatModel(id: unknown, localEnabled: boolean) {
  if (localEnabled && id === LOCAL_CHAT_MODEL.id) return LOCAL_CHAT_MODEL;
  return getChatModel(id);
}

export function getChatModel(id: unknown) {
  return CHAT_MODELS.find((model) => model.id === id);
}

export function resolveChatModel(id: unknown) {
  if (id === undefined) return DEFAULT_CHAT_MODEL;
  const model = getChatModel(id);
  if (!model) throw new Error("Unsupported chat model.");
  return model;
}

export function resolveRequestedChatModel(id: unknown, localEnabled: boolean) {
  if (localEnabled && id === undefined) {
    throw new Error("Select a model before starting a chat.");
  }
  if (id === LOCAL_CHAT_MODEL.id) {
    if (!localEnabled) throw new Error("Local Docker AI is not enabled.");
    return LOCAL_CHAT_MODEL;
  }
  return resolveChatModel(id);
}
