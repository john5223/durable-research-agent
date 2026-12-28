import type { AvailableChatModelId, ChatModelId } from "./chat-models";

export interface ChatSession {
  id: string;
  name: string;
  createdAt: number;
  modelId?: ChatModelId;
  devModelId?: AvailableChatModelId;
}

export function removeSession(
  sessions: ChatSession[],
  activeSessionId: string,
  deletedId: string,
  createSession: () => ChatSession
) {
  const remaining = sessions.filter((session) => session.id !== deletedId);
  const nextSessions = remaining.length ? remaining : [createSession()];
  return {
    sessions: nextSessions,
    activeSessionId:
      activeSessionId === deletedId ? nextSessions[0].id : activeSessionId
  };
}
