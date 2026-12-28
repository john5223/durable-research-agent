import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { LOCAL_CHAT_MODEL } from "./chat-models";

const LOCAL_MODEL_URL = "http://127.0.0.1:12434/engines/v1";

export function isLocalAIEnabled(env: Env): boolean {
  return env.LOCAL_AI_ENABLED === "true";
}

export function localGemma() {
  return createOpenAICompatible({
    name: "docker-model-runner",
    baseURL: LOCAL_MODEL_URL
  }).chatModel(LOCAL_CHAT_MODEL.id);
}
