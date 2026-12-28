import { Suspense, useCallback, useState, useEffect, useRef } from "react";
import { useAgent } from "agents/react";
import { useAgentChat } from "@cloudflare/ai-chat/react";
import { getToolName, isToolUIPart, type UIMessage } from "ai";
import type { MCPServersState } from "agents";
import type { ChatAgent } from "./server";
import {
  CHAT_MODELS,
  DEFAULT_CHAT_MODEL,
  LOCAL_CHAT_MODEL,
  getAvailableChatModel,
  getChatModel,
  type AvailableChatModelId
} from "./chat-models";
import { removeSession, type ChatSession } from "./session-list";
import { googleVoices, preferredVoice } from "./speech-voices";
import {
  Badge,
  Button,
  Empty,
  InputArea,
  PoweredByCloudflare,
  Surface,
  Switch,
  Text
} from "@cloudflare/kumo";
import { Toasty, useKumoToastManager } from "@cloudflare/kumo/components/toast";
import { Streamdown } from "streamdown";
import { code } from "@streamdown/code";
import {
  PaperPlaneRightIcon,
  StopIcon,
  TrashIcon,
  GearIcon,
  ChatCircleDotsIcon,
  CircleIcon,
  MoonIcon,
  SunIcon,
  CheckCircleIcon,
  XCircleIcon,
  BrainIcon,
  CaretDownIcon,
  BugIcon,
  PlugsConnectedIcon,
  PlusIcon,
  SignInIcon,
  XIcon,
  WrenchIcon,
  PaperclipIcon,
  ImageIcon,
  MicrophoneIcon,
  SpeakerHighIcon,
  PencilSimpleIcon
} from "@phosphor-icons/react";

// ── Attachment helpers ────────────────────────────────────────────────

interface Attachment {
  id: string;
  file: File;
  preview: string;
  mediaType: string;
}

function createAttachment(file: File): Attachment {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    file,
    preview: URL.createObjectURL(file),
    mediaType: file.type || "application/octet-stream"
  };
}

function fileToDataUri(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function messageText(message: UIMessage): string {
  return message.parts
    .filter((part) => part.type === "text")
    .map((part) => part.text)
    .join("\n");
}

function sessionModel(session: ChatSession | undefined, localEnabled: boolean) {
  return localEnabled
    ? (getAvailableChatModel(session?.devModelId, true) ?? LOCAL_CHAT_MODEL)
    : (getChatModel(session?.modelId) ?? DEFAULT_CHAT_MODEL);
}

const SESSION_STORAGE_KEY = "durable-research-agent:sessions";
const ACTIVE_SESSION_STORAGE_KEY = "durable-research-agent:active-session";
const SPEECH_VOICE_STORAGE_KEY = "durable-research-agent:speech-voice";
const SIDEBAR_POSITION_STORAGE_KEY = "durable-research-agent:sidebar-position";

function newSessionId(): string {
  return typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function loadSessions(): ChatSession[] {
  try {
    const saved = JSON.parse(
      localStorage.getItem(SESSION_STORAGE_KEY) ?? "[]"
    ) as ChatSession[];
    if (Array.isArray(saved) && saved.length > 0) {
      return saved;
    }
  } catch {
    // Fall back to a new default session.
  }
  const defaultSession = {
    id: "default",
    name: "Research 1",
    createdAt: Date.now()
  };
  localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify([defaultSession]));
  localStorage.setItem(ACTIVE_SESSION_STORAGE_KEY, defaultSession.id);
  return [defaultSession];
}

// ── Small components ──────────────────────────────────────────────────

function ThemeToggle() {
  const [dark, setDark] = useState(
    () => document.documentElement.getAttribute("data-mode") === "dark"
  );

  const toggle = useCallback(() => {
    const next = !dark;
    setDark(next);
    const mode = next ? "dark" : "light";
    document.documentElement.setAttribute("data-mode", mode);
    document.documentElement.style.colorScheme = mode;
    localStorage.setItem("theme", mode);
  }, [dark]);

  return (
    <Button
      variant="secondary"
      shape="square"
      icon={dark ? <SunIcon size={16} /> : <MoonIcon size={16} />}
      onClick={toggle}
      aria-label="Toggle theme"
    />
  );
}

// ── Tool rendering ────────────────────────────────────────────────────

function ToolIO({ label, value }: { label: string; value: unknown }) {
  if (value === undefined || value === null) return null;
  const text =
    typeof value === "string" ? value : JSON.stringify(value, null, 2);
  if (!text) return null;
  return (
    <div className="mt-1">
      <Text size="xs" variant="secondary" bold>
        {label}
      </Text>
      <pre className="mt-0.5 font-mono text-xs text-kumo-subtle whitespace-pre-wrap overflow-auto max-h-64">
        {text}
      </pre>
    </div>
  );
}

function ToolPartView({
  part,
  addToolApprovalResponse
}: {
  part: UIMessage["parts"][number];
  addToolApprovalResponse: (response: {
    id: string;
    approved: boolean;
  }) => void;
}) {
  if (!isToolUIPart(part)) return null;
  const toolName = getToolName(part);

  // Completed
  if (part.state === "output-available") {
    return (
      <div className="flex justify-start">
        <Surface className="max-w-[85%] px-4 py-2.5 rounded-xl ring ring-kumo-line">
          <div className="flex items-center gap-2 mb-1">
            <GearIcon size={14} className="text-kumo-inactive" />
            <Text size="xs" variant="secondary" bold>
              {toolName}
            </Text>
            <Badge variant="secondary">Done</Badge>
          </div>
          <ToolIO label="Input" value={part.input} />
          <ToolIO label="Output" value={part.output} />
        </Surface>
      </div>
    );
  }

  // Needs approval
  if ("approval" in part && part.state === "approval-requested") {
    const approvalId = (part.approval as { id?: string })?.id;
    return (
      <div className="flex justify-start">
        <Surface className="max-w-[85%] px-4 py-3 rounded-xl ring-2 ring-kumo-warning">
          <div className="flex items-center gap-2 mb-2">
            <GearIcon size={14} className="text-kumo-warning" />
            <Text size="sm" bold>
              Approval needed: {toolName}
            </Text>
          </div>
          <div className="font-mono mb-3">
            <Text size="xs" variant="secondary">
              {JSON.stringify(part.input, null, 2)}
            </Text>
          </div>
          <div className="flex gap-2">
            <Button
              variant="primary"
              size="sm"
              icon={<CheckCircleIcon size={14} />}
              onClick={() => {
                if (approvalId) {
                  addToolApprovalResponse({ id: approvalId, approved: true });
                }
              }}
            >
              Approve
            </Button>
            <Button
              variant="secondary"
              size="sm"
              icon={<XCircleIcon size={14} />}
              onClick={() => {
                if (approvalId) {
                  addToolApprovalResponse({ id: approvalId, approved: false });
                }
              }}
            >
              Reject
            </Button>
          </div>
        </Surface>
      </div>
    );
  }

  // Rejected / denied
  if (
    part.state === "output-denied" ||
    ("approval" in part &&
      (part.approval as { approved?: boolean })?.approved === false)
  ) {
    return (
      <div className="flex justify-start">
        <Surface className="max-w-[85%] px-4 py-2.5 rounded-xl ring ring-kumo-line">
          <div className="flex items-center gap-2">
            <XCircleIcon size={14} className="text-kumo-danger" />
            <Text size="xs" variant="secondary" bold>
              {toolName}
            </Text>
            <Badge variant="secondary">Rejected</Badge>
          </div>
        </Surface>
      </div>
    );
  }

  // Errored
  if (part.state === "output-error") {
    const errorText = part.errorText;
    return (
      <div className="flex justify-start">
        <Surface className="max-w-[85%] px-4 py-2.5 rounded-xl ring-2 ring-kumo-danger">
          <div className="flex items-center gap-2 mb-1">
            <XCircleIcon size={14} className="text-kumo-danger" />
            <Text size="xs" variant="secondary" bold>
              {toolName}
            </Text>
            <Badge variant="destructive">Error</Badge>
          </div>
          <div className="font-mono">
            <Text size="xs" variant="secondary">
              {errorText || "Tool call failed"}
            </Text>
          </div>
        </Surface>
      </div>
    );
  }

  // Executing
  if (part.state === "input-available" || part.state === "input-streaming") {
    return (
      <div className="flex justify-start">
        <Surface className="max-w-[85%] px-4 py-2.5 rounded-xl ring ring-kumo-line">
          <div className="flex items-center gap-2">
            <GearIcon size={14} className="text-kumo-inactive animate-spin" />
            <Text size="xs" variant="secondary">
              Running {toolName}...
            </Text>
          </div>
          <ToolIO label="Input" value={part.input} />
        </Surface>
      </div>
    );
  }

  return null;
}

// ── Main chat ─────────────────────────────────────────────────────────

interface ChatProps {
  sessionId: string;
  sessions: ChatSession[];
  localEnabled: boolean;
  onSwitchSession: (sessionId: string) => void;
  onCreateSession: () => void;
  onRenameSession: (sessionId: string) => void;
  onDeleteSession: (sessionId: string) => void;
  onChangeModel: (sessionId: string, modelId: AvailableChatModelId) => void;
}

function Chat({
  sessionId,
  sessions,
  localEnabled,
  onSwitchSession,
  onCreateSession,
  onRenameSession,
  onDeleteSession,
  onChangeModel
}: ChatProps) {
  const selectedModel = sessionModel(
    sessions.find((session) => session.id === sessionId),
    localEnabled
  );
  const usingLocal = selectedModel.id === LOCAL_CHAT_MODEL.id;
  const [connected, setConnected] = useState(false);
  const [input, setInput] = useState("");
  const [showDebug, setShowDebug] = useState(false);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [sidebarPosition, setSidebarPosition] = useState<"left" | "right">(() =>
    localStorage.getItem(SIDEBAR_POSITION_STORAGE_KEY) === "right"
      ? "right"
      : "left"
  );
  const [voiceOutput, setVoiceOutput] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [speechVoices, setSpeechVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [speechVoiceId, setSpeechVoiceId] = useState(
    () => localStorage.getItem(SPEECH_VOICE_STORAGE_KEY) ?? ""
  );
  const selectedSpeechVoiceRef = useRef<SpeechSynthesisVoice | undefined>(
    undefined
  );
  const availableGoogleVoices = googleVoices(speechVoices);
  const selectedSpeechVoice =
    availableGoogleVoices.find((voice) => voice.voiceURI === speechVoiceId) ??
    preferredVoice(speechVoices, navigator.language);
  selectedSpeechVoiceRef.current = selectedSpeechVoice;
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const toasts = useKumoToastManager();
  const [mcpState, setMcpState] = useState<MCPServersState>({
    prompts: [],
    resources: [],
    servers: {},
    tools: []
  });
  const [showMcpPanel, setShowMcpPanel] = useState(false);
  const [mcpName, setMcpName] = useState("");
  const [mcpUrl, setMcpUrl] = useState("");
  const [isAddingServer, setIsAddingServer] = useState(false);
  const mcpPanelRef = useRef<HTMLDivElement>(null);

  const agent = useAgent<ChatAgent>({
    agent: "ChatAgent",
    name: sessionId,
    onOpen: useCallback(() => setConnected(true), []),
    onClose: useCallback(() => setConnected(false), []),
    onError: useCallback(
      (error: Event) => console.error("WebSocket error:", error),
      []
    ),
    onMcpUpdate: useCallback((state: MCPServersState) => {
      setMcpState(state);
    }, []),
    onMessage: useCallback(
      (message: MessageEvent) => {
        try {
          const data = JSON.parse(String(message.data));
          if (data.type === "scheduled-task") {
            toasts.add({
              title: "Scheduled task completed",
              description: data.description,
              timeout: 0
            });
          }
        } catch {
          // Not JSON or not our event
        }
      },
      [toasts]
    )
  });

  // Close MCP panel when clicking outside
  useEffect(() => {
    if (!showMcpPanel) return;
    function handleClickOutside(e: MouseEvent) {
      if (
        mcpPanelRef.current &&
        !mcpPanelRef.current.contains(e.target as Node)
      ) {
        setShowMcpPanel(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showMcpPanel]);

  const handleAddServer = async () => {
    if (!mcpName.trim() || !mcpUrl.trim()) return;
    setIsAddingServer(true);
    try {
      await agent.stub.addServer(mcpName.trim(), mcpUrl.trim());
      setMcpName("");
      setMcpUrl("");
    } catch (e) {
      console.error("Failed to add MCP server:", e);
    } finally {
      setIsAddingServer(false);
    }
  };

  const handleRemoveServer = async (serverId: string) => {
    try {
      await agent.stub.removeServer(serverId);
    } catch (e) {
      console.error("Failed to remove MCP server:", e);
    }
  };

  const serverEntries = Object.entries(mcpState.servers);
  const mcpToolCount = mcpState.tools.length;

  const {
    messages,
    sendMessage,
    clearHistory,
    addToolApprovalResponse,
    stop,
    status,
    error: chatError
  } = useAgentChat({
    agent,
    body: { model: selectedModel.id },
    experimental_throttle: 100,
    onToolCall: async ({ toolCall, addToolOutput }) => {
      if (toolCall.toolName === "getUserTimezone") {
        addToolOutput({
          toolCallId: toolCall.toolCallId,
          output: {
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            localTime: new Date().toLocaleTimeString()
          }
        });
      }
    }
  });

  const isStreaming = status === "streaming" || status === "submitted";

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Re-focus the input after streaming ends
  useEffect(() => {
    if (!isStreaming && textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [isStreaming]);

  const addFiles = useCallback((files: FileList | File[]) => {
    const images = Array.from(files).filter((f) => f.type.startsWith("image/"));
    if (images.length === 0) return;
    setAttachments((prev) => [...prev, ...images.map(createAttachment)]);
  }, []);

  const removeAttachment = useCallback((id: string) => {
    setAttachments((prev) => {
      const att = prev.find((a) => a.id === id);
      if (att) URL.revokeObjectURL(att.preview);
      return prev.filter((a) => a.id !== id);
    });
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer.types.includes("Files")) setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget === e.target) setIsDragging(false);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(false);
      if (e.dataTransfer.files.length > 0) addFiles(e.dataTransfer.files);
    },
    [addFiles]
  );

  const handlePaste = useCallback(
    (e: React.ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      const files: File[] = [];
      for (const item of items) {
        if (item.kind === "file") {
          const file = item.getAsFile();
          if (file) files.push(file);
        }
      }
      if (files.length > 0) {
        e.preventDefault();
        addFiles(files);
      }
    },
    [addFiles]
  );

  const send = useCallback(async () => {
    const text = input.trim();
    if ((!text && attachments.length === 0) || isStreaming) return;
    setInput("");

    const parts: Array<
      | { type: "text"; text: string }
      | { type: "file"; mediaType: string; url: string }
    > = [];
    if (text) parts.push({ type: "text", text });

    for (const att of attachments) {
      const dataUri = await fileToDataUri(att.file);
      parts.push({ type: "file", mediaType: att.mediaType, url: dataUri });
    }

    for (const att of attachments) URL.revokeObjectURL(att.preview);
    setAttachments([]);

    sendMessage({ role: "user", parts });
    if (textareaRef.current) textareaRef.current.style.height = "auto";
  }, [input, attachments, isStreaming, sendMessage]);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.stop();
    }
  }, []);

  const startRecording = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setVoiceError("Microphone recording is not supported by this browser.");
      return;
    }

    setVoiceError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredTypes = [
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/mp4"
      ];
      const mimeType =
        preferredTypes.find((type) => MediaRecorder.isTypeSupported(type)) ??
        "";
      const recorder = new MediaRecorder(
        stream,
        mimeType ? { mimeType } : undefined
      );

      mediaStreamRef.current = stream;
      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) audioChunksRef.current.push(event.data);
      };
      recorder.onstop = async () => {
        setIsRecording(false);
        stream.getTracks().forEach((track) => track.stop());
        mediaStreamRef.current = null;
        mediaRecorderRef.current = null;

        const blob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || "audio/webm"
        });
        audioChunksRef.current = [];
        if (blob.size === 0) {
          setVoiceError("No audio was captured. Try recording again.");
          return;
        }
        if (blob.size > 10 * 1024 * 1024) {
          setVoiceError(
            "Recording is too large. Keep the message under 10 MB."
          );
          return;
        }

        setIsTranscribing(true);
        try {
          const response = await fetch("/api/transcribe", {
            method: "POST",
            headers: {
              "Content-Type": blob.type || "application/octet-stream",
              "X-Chat-Model": selectedModel.id
            },
            body: blob
          });
          const payload = (await response.json()) as {
            text?: string;
            error?: string;
          };
          if (!response.ok) {
            throw new Error(payload.error || "Speech transcription failed.");
          }
          const transcript = payload.text?.trim();
          if (!transcript) {
            setVoiceError("No speech was detected. Try recording again.");
            return;
          }
          setInput("");
          sendMessage({
            role: "user",
            parts: [{ type: "text", text: transcript }]
          });
        } catch (error) {
          setVoiceError(
            error instanceof Error
              ? error.message
              : "Speech transcription failed."
          );
        } finally {
          setIsTranscribing(false);
        }
      };
      recorder.start();
      setIsRecording(true);
    } catch (error) {
      const denied =
        error instanceof DOMException &&
        (error.name === "NotAllowedError" ||
          error.name === "PermissionDeniedError");
      setVoiceError(
        denied
          ? "Microphone permission was denied. Allow access and try again."
          : "Could not start the microphone."
      );
    }
  }, [sendMessage, selectedModel.id]);

  useEffect(() => {
    if (typeof window.speechSynthesis === "undefined") return;
    const synth = window.speechSynthesis;
    const updateVoices = () => setSpeechVoices(synth.getVoices());
    updateVoices();
    synth.addEventListener("voiceschanged", updateVoices);
    return () => {
      synth.removeEventListener("voiceschanged", updateVoices);
      synth.cancel();
    };
  }, []);

  const speakText = useCallback((text: string) => {
    if (typeof window.speechSynthesis === "undefined") {
      setVoiceError("Speech output is not available in this browser.");
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    if (selectedSpeechVoiceRef.current) {
      utterance.voice = selectedSpeechVoiceRef.current;
    }
    utterance.onerror = (event) => {
      if (event.error !== "canceled" && event.error !== "interrupted") {
        setVoiceError(`Speech output failed: ${event.error}.`);
      }
    };
    setVoiceError(null);
    window.speechSynthesis.speak(utterance);
  }, []);

  useEffect(() => {
    if (!voiceOutput || typeof window.speechSynthesis === "undefined") return;
    const latestAssistant = [...messages]
      .reverse()
      .find((message) => message.role === "assistant");
    if (!latestAssistant || isStreaming) return;
    const text = messageText(latestAssistant).trim();
    if (!text) return;

    speakText(text);
  }, [messages, voiceOutput, isStreaming, speakText]);

  return (
    <div
      className={`flex h-screen bg-kumo-elevated relative ${
        sidebarPosition === "right" ? "flex-row-reverse" : ""
      }`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {isDragging && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-kumo-elevated/80 backdrop-blur-sm border-2 border-dashed border-kumo-brand rounded-xl m-2 pointer-events-none">
          <div className="flex flex-col items-center gap-2 text-kumo-brand">
            <ImageIcon size={40} />
            <Text variant="heading3" as="span">
              Drop images here
            </Text>
          </div>
        </div>
      )}

      <aside
        className={`hidden md:flex w-64 shrink-0 flex-col border-kumo-line bg-kumo-base ${
          sidebarPosition === "right" ? "border-l" : "border-r"
        }`}
      >
        <div className="flex items-center justify-between px-4 py-4">
          <Text size="sm" bold>
            Sessions
          </Text>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="rounded-md px-2 py-1 text-xs text-kumo-subtle hover:bg-kumo-control hover:text-kumo-default"
              aria-label={`Move sessions to the ${sidebarPosition === "left" ? "right" : "left"}`}
              onClick={() => {
                const next = sidebarPosition === "left" ? "right" : "left";
                try {
                  localStorage.setItem(SIDEBAR_POSITION_STORAGE_KEY, next);
                  setSidebarPosition(next);
                } catch (error) {
                  toasts.add({
                    title: "Could not save sidebar position",
                    description:
                      error instanceof Error ? error.message : "Unknown error",
                    timeout: 0
                  });
                }
              }}
            >
              Move {sidebarPosition === "left" ? "right" : "left"}
            </button>
            <Button
              type="button"
              variant="secondary"
              shape="square"
              aria-label="New research session"
              title="New research session"
              icon={<PlusIcon size={16} />}
              onClick={onCreateSession}
            />
          </div>
        </div>
        <nav
          aria-label="Research sessions"
          className="flex-1 space-y-1 px-2 pb-4"
        >
          {sessions.map((session) => (
            <div
              key={session.id}
              className={`group flex items-center rounded-lg transition-colors ${
                session.id === sessionId
                  ? "bg-kumo-control text-kumo-default ring-1 ring-kumo-line"
                  : "text-kumo-subtle hover:bg-kumo-control/70 hover:text-kumo-default"
              }`}
            >
              <button
                type="button"
                onClick={() => onSwitchSession(session.id)}
                aria-current={session.id === sessionId ? "page" : undefined}
                className="min-w-0 flex-1 px-3 py-2.5 text-left"
              >
                <span className="block truncate text-sm">{session.name}</span>
                <span className="mt-0.5 block text-xs text-kumo-inactive">
                  {sessionModel(session, localEnabled).name}
                </span>
              </button>
              <button
                type="button"
                onClick={() => onRenameSession(session.id)}
                aria-label={`Rename ${session.name}`}
                title={`Rename ${session.name}`}
                className="mr-1.5 rounded-md p-1.5 text-kumo-inactive opacity-0 transition-opacity hover:bg-kumo-control hover:text-kumo-default group-hover:opacity-100 focus:opacity-100"
              >
                <PencilSimpleIcon size={14} />
              </button>
              <button
                type="button"
                onClick={() => onDeleteSession(session.id)}
                aria-label={`Delete ${session.name}`}
                title={`Delete ${session.name}`}
                disabled={isStreaming || isRecording || isTranscribing}
                className="mr-1.5 rounded-md p-1.5 text-kumo-inactive opacity-0 transition-opacity hover:bg-kumo-control hover:text-kumo-danger group-hover:opacity-100 focus:opacity-100 disabled:opacity-30"
              >
                <TrashIcon size={14} />
              </button>
            </div>
          ))}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Header */}
        <header className="px-5 py-4 bg-kumo-base border-b border-kumo-line">
          <div className="max-w-3xl mx-auto flex items-center justify-between">
            <div className="flex items-center gap-3">
              <h1 className="text-lg font-semibold text-kumo-default">
                <span className="mr-2">🔬</span>Durable Research Agent
              </h1>
              <select
                value={sessionId}
                onChange={(event) => onSwitchSession(event.target.value)}
                aria-label="Research session"
                className="md:hidden rounded-md border border-kumo-line bg-kumo-base px-2 py-1 text-xs text-kumo-default"
              >
                {sessions.map((session) => (
                  <option key={session.id} value={session.id}>
                    {session.name} — {sessionModel(session, localEnabled).name}
                  </option>
                ))}
              </select>
              <Button
                type="button"
                variant="ghost"
                shape="square"
                aria-label="Delete current session"
                icon={<TrashIcon size={16} />}
                onClick={() => onDeleteSession(sessionId)}
                disabled={isStreaming || isRecording || isTranscribing}
                className="md:hidden"
              />
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5">
                <CircleIcon
                  size={8}
                  weight="fill"
                  className={
                    connected ? "text-kumo-success" : "text-kumo-danger"
                  }
                />
                <Text size="xs" variant="secondary">
                  {connected ? "Connected" : "Disconnected"}
                </Text>
              </div>
              <div className="flex items-center gap-1.5">
                <BugIcon size={14} className="text-kumo-inactive" />
                <Switch
                  checked={showDebug}
                  onCheckedChange={setShowDebug}
                  size="sm"
                  aria-label="Toggle debug mode"
                />
              </div>
              <Button
                type="button"
                variant={voiceOutput ? "primary" : "secondary"}
                shape="square"
                aria-label={
                  voiceOutput
                    ? "Turn off spoken replies"
                    : "Turn on spoken replies"
                }
                title={voiceOutput ? "Spoken replies on" : "Spoken replies off"}
                icon={<SpeakerHighIcon size={16} />}
                onClick={() => {
                  if (
                    voiceOutput &&
                    typeof window.speechSynthesis !== "undefined"
                  ) {
                    window.speechSynthesis.cancel();
                  }
                  setVoiceOutput((enabled) => !enabled);
                }}
              />
              <ThemeToggle />
              <div className="relative" ref={mcpPanelRef}>
                <Button
                  variant="secondary"
                  icon={<PlugsConnectedIcon size={16} />}
                  onClick={() => setShowMcpPanel(!showMcpPanel)}
                >
                  MCP
                  {mcpToolCount > 0 && (
                    <Badge variant="primary" className="ml-1.5">
                      <WrenchIcon size={10} className="mr-0.5" />
                      {mcpToolCount}
                    </Badge>
                  )}
                </Button>

                {/* MCP Dropdown Panel */}
                {showMcpPanel && (
                  <div className="absolute right-0 top-full mt-2 w-96 z-50">
                    <Surface className="rounded-xl ring ring-kumo-line shadow-lg p-4 space-y-4">
                      {/* Panel Header */}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <PlugsConnectedIcon
                            size={16}
                            className="text-kumo-accent"
                          />
                          <Text size="sm" bold>
                            MCP Servers
                          </Text>
                          {serverEntries.length > 0 && (
                            <Badge variant="secondary">
                              {serverEntries.length}
                            </Badge>
                          )}
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          shape="square"
                          aria-label="Close MCP panel"
                          icon={<XIcon size={14} />}
                          onClick={() => setShowMcpPanel(false)}
                        />
                      </div>

                      {/* Add Server Form */}
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          handleAddServer();
                        }}
                        className="space-y-2"
                      >
                        <input
                          type="text"
                          value={mcpName}
                          onChange={(e) => setMcpName(e.target.value)}
                          aria-label="MCP server name"
                          placeholder="Server name"
                          className="w-full px-3 py-1.5 text-sm rounded-lg border border-kumo-line bg-kumo-base text-kumo-default placeholder:text-kumo-inactive focus:outline-none focus:ring-1 focus:ring-kumo-accent"
                        />
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={mcpUrl}
                            onChange={(e) => setMcpUrl(e.target.value)}
                            aria-label="MCP server URL"
                            placeholder="https://mcp.example.com"
                            className="flex-1 px-3 py-1.5 text-sm rounded-lg border border-kumo-line bg-kumo-base text-kumo-default placeholder:text-kumo-inactive focus:outline-none focus:ring-1 focus:ring-kumo-accent font-mono"
                          />
                          <Button
                            type="submit"
                            variant="primary"
                            size="sm"
                            icon={<PlusIcon size={14} />}
                            disabled={
                              isAddingServer ||
                              !mcpName.trim() ||
                              !mcpUrl.trim()
                            }
                          >
                            {isAddingServer ? "..." : "Add"}
                          </Button>
                        </div>
                      </form>

                      {/* Server List */}
                      {serverEntries.length > 0 && (
                        <div className="space-y-2 max-h-60 overflow-y-auto">
                          {serverEntries.map(([id, server]) => (
                            <div
                              key={id}
                              className="flex items-start justify-between p-2.5 rounded-lg border border-kumo-line"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2">
                                  <span className="text-sm font-medium text-kumo-default truncate">
                                    {server.name}
                                  </span>
                                  <Badge
                                    variant={
                                      server.state === "ready"
                                        ? "primary"
                                        : server.state === "failed"
                                          ? "destructive"
                                          : "secondary"
                                    }
                                  >
                                    {server.state}
                                  </Badge>
                                </div>
                                <span className="text-xs font-mono text-kumo-subtle truncate block mt-0.5">
                                  {server.server_url}
                                </span>
                                {server.state === "failed" && server.error && (
                                  <span className="text-xs text-red-500 block mt-0.5">
                                    {server.error}
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-1 shrink-0 ml-2">
                                {server.state === "authenticating" &&
                                  server.auth_url && (
                                    <Button
                                      variant="primary"
                                      size="sm"
                                      icon={<SignInIcon size={12} />}
                                      onClick={() =>
                                        window.open(
                                          server.auth_url as string,
                                          "oauth",
                                          "width=600,height=800"
                                        )
                                      }
                                    >
                                      Auth
                                    </Button>
                                  )}
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  shape="square"
                                  aria-label="Remove server"
                                  icon={<TrashIcon size={12} />}
                                  onClick={() => handleRemoveServer(id)}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Tool Summary */}
                      {mcpToolCount > 0 && (
                        <div className="pt-2 border-t border-kumo-line">
                          <div className="flex items-center gap-2">
                            <WrenchIcon
                              size={14}
                              className="text-kumo-subtle"
                            />
                            <span className="text-xs text-kumo-subtle">
                              {mcpToolCount} tool
                              {mcpToolCount !== 1 ? "s" : ""} available from MCP
                              servers
                            </span>
                          </div>
                        </div>
                      )}
                    </Surface>
                  </div>
                )}
              </div>
              <Button
                variant="secondary"
                icon={<TrashIcon size={16} />}
                onClick={clearHistory}
              >
                Clear
              </Button>
            </div>
          </div>
          <div className="max-w-3xl mx-auto mt-3 flex flex-wrap items-center gap-2 text-xs">
            <label htmlFor="chat-model" className="text-kumo-subtle">
              Chat model
            </label>
            <select
              id="chat-model"
              value={selectedModel.id}
              disabled={isStreaming || isTranscribing || isRecording}
              onChange={(event) => {
                const model = getAvailableChatModel(
                  event.target.value,
                  localEnabled
                );
                if (model) onChangeModel(sessionId, model.id);
              }}
              className="max-w-full rounded-md border border-kumo-line bg-kumo-base px-2 py-1 text-kumo-default"
            >
              {localEnabled && (
                <option value={LOCAL_CHAT_MODEL.id}>
                  {LOCAL_CHAT_MODEL.name} — no cloud inference charges
                </option>
              )}
              {CHAT_MODELS.map((model) => (
                <option key={model.id} value={model.id}>
                  {model.name} — ${model.inputPrice} input / $
                  {model.outputPrice} output
                </option>
              ))}
            </select>
            <span className="text-kumo-subtle">
              {usingLocal ? "Local inference" : "Cloud: USD per 1M tokens"}
            </span>
            <a
              href="https://developers.cloudflare.com/workers-ai/platform/pricing/"
              target="_blank"
              rel="noreferrer"
              className="text-kumo-brand underline"
            >
              Pricing &amp; free allowance
            </a>
            {!usingLocal && localEnabled && (
              <span className="text-kumo-subtle">
                Cloud requests and voice transcription may incur charges.
              </span>
            )}
          </div>
          {voiceOutput && (
            <div className="flex flex-wrap items-center gap-2 px-4 pb-3 text-xs">
              <label htmlFor="speech-voice">Spoken voice</label>
              <select
                id="speech-voice"
                value={
                  availableGoogleVoices.some(
                    (voice) => voice.voiceURI === speechVoiceId
                  )
                    ? speechVoiceId
                    : ""
                }
                onChange={(event) => {
                  const voice = event.target.value;
                  setSpeechVoiceId(voice);
                  localStorage.setItem(SPEECH_VOICE_STORAGE_KEY, voice);
                }}
                className="max-w-full rounded-md border border-kumo-line bg-kumo-base px-2 py-1 text-kumo-default"
              >
                <option value="">
                  Automatic (Google UK English Female when available)
                </option>
                {availableGoogleVoices.map((voice) => (
                  <option key={voice.voiceURI} value={voice.voiceURI}>
                    {voice.name} ({voice.lang},{" "}
                    {voice.localService ? "device" : "online"})
                  </option>
                ))}
              </select>
              <Button
                type="button"
                variant="secondary"
                onClick={() => speakText("Hello! This is how I sound.")}
              >
                Preview voice
              </Button>
              <span className="text-kumo-subtle">
                {speechVoices.length > 0 &&
                  !availableGoogleVoices.some(
                    (voice) => voice.voiceURI === speechVoiceId
                  ) &&
                  selectedSpeechVoice?.name !== "Google UK English Female" &&
                  `Google UK English Female unavailable; using ${selectedSpeechVoice?.name ?? "the browser default"}. `}
                Voices depend on your browser and device; online voices may send
                text to a service.
              </span>
            </div>
          )}
        </header>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto">
          <div className="max-w-3xl mx-auto px-5 py-6 space-y-5">
            {messages.length === 0 && (
              <Empty
                icon={<ChatCircleDotsIcon size={32} />}
                title="Start a conversation"
                contents={
                  <div className="flex flex-wrap justify-center gap-2">
                    {[
                      "What's the weather in Paris?",
                      "What timezone am I in?",
                      "Calculate 5000 * 3",
                      "Remind me in 5 minutes to take a break"
                    ].map((prompt) => (
                      <Button
                        key={prompt}
                        variant="outline"
                        size="sm"
                        disabled={isStreaming}
                        onClick={() => {
                          sendMessage({
                            role: "user",
                            parts: [{ type: "text", text: prompt }]
                          });
                        }}
                      >
                        {prompt}
                      </Button>
                    ))}
                  </div>
                }
              />
            )}

            {messages.map((message: UIMessage, index: number) => {
              const isUser = message.role === "user";
              const isLastAssistant =
                message.role === "assistant" && index === messages.length - 1;

              return (
                <div
                  key={`${message.id}-${message.role}-${index}`}
                  className="space-y-2"
                >
                  {showDebug && (
                    <pre className="text-[11px] text-kumo-subtle bg-kumo-control rounded-lg p-3 overflow-auto max-h-64">
                      {JSON.stringify(message, null, 2)}
                    </pre>
                  )}

                  {/* Render parts in chronological (array) order */}
                  {message.parts.map((part, i) => {
                    const key = `${message.id}-${i}`;

                    if (isToolUIPart(part)) {
                      return (
                        <ToolPartView
                          key={key}
                          part={part}
                          addToolApprovalResponse={addToolApprovalResponse}
                        />
                      );
                    }

                    if (part.type === "reasoning") {
                      if (!part.text.trim()) return null;
                      const isDone = part.state === "done" || !isStreaming;
                      return (
                        <div key={key} className="flex justify-start">
                          <details
                            className="max-w-[85%] w-full"
                            open={!isDone}
                          >
                            <summary className="flex items-center gap-2 cursor-pointer px-3 py-2 rounded-lg bg-purple-500/10 border border-purple-500/20 text-sm select-none">
                              <BrainIcon
                                size={14}
                                className="text-purple-400"
                              />
                              <span className="font-medium text-kumo-default">
                                Reasoning
                              </span>
                              {isDone ? (
                                <span className="text-xs text-kumo-success">
                                  Complete
                                </span>
                              ) : (
                                <span className="text-xs text-kumo-brand">
                                  Thinking...
                                </span>
                              )}
                              <CaretDownIcon
                                size={14}
                                className="ml-auto text-kumo-inactive"
                              />
                            </summary>
                            <pre className="mt-2 px-3 py-2 rounded-lg bg-kumo-control text-xs text-kumo-default whitespace-pre-wrap overflow-auto max-h-64">
                              {part.text}
                            </pre>
                          </details>
                        </div>
                      );
                    }

                    if (
                      part.type === "file" &&
                      part.mediaType.startsWith("image/")
                    ) {
                      return (
                        <div
                          key={key}
                          className={`flex ${isUser ? "justify-end" : "justify-start"}`}
                        >
                          <img
                            src={part.url}
                            alt="Attachment"
                            className="max-h-64 rounded-xl border border-kumo-line object-contain"
                          />
                        </div>
                      );
                    }

                    if (part.type === "text") {
                      if (!part.text) return null;

                      if (isUser) {
                        return (
                          <div key={key} className="flex justify-end">
                            <div className="max-w-[85%] px-4 py-2.5 rounded-2xl rounded-br-md bg-kumo-contrast text-kumo-inverse leading-relaxed">
                              {part.text}
                            </div>
                          </div>
                        );
                      }

                      return (
                        <div key={key} className="flex justify-start">
                          <div className="max-w-[85%] rounded-2xl rounded-bl-md bg-kumo-base text-kumo-default leading-relaxed">
                            <Streamdown
                              className="sd-theme rounded-2xl rounded-bl-md p-3"
                              plugins={{ code }}
                              controls={false}
                              isAnimating={isLastAssistant && isStreaming}
                            >
                              {part.text}
                            </Streamdown>
                          </div>
                        </div>
                      );
                    }

                    return null;
                  })}
                </div>
              );
            })}

            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Input */}
        <div className="border-t border-kumo-line bg-kumo-base">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
            className="max-w-3xl mx-auto px-5 py-4"
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*"
              aria-label="Upload image attachments"
              className="hidden"
              onChange={(e) => {
                if (e.target.files) addFiles(e.target.files);
                e.target.value = "";
              }}
            />

            {attachments.length > 0 && (
              <div className="flex gap-2 mb-2 flex-wrap">
                {attachments.map((att) => (
                  <div
                    key={att.id}
                    className="relative group rounded-lg border border-kumo-line bg-kumo-control overflow-hidden"
                  >
                    <img
                      src={att.preview}
                      alt={att.file.name}
                      className="h-16 w-16 object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => removeAttachment(att.id)}
                      className="absolute top-0.5 right-0.5 rounded-full bg-kumo-contrast/80 text-kumo-inverse p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                      aria-label={`Remove ${att.file.name}`}
                    >
                      <XIcon size={10} />
                    </button>
                  </div>
                ))}
              </div>
            )}
            {chatError && (
              <p role="alert" className="mb-2 text-xs text-kumo-danger">
                Chat request failed: {chatError.message}
              </p>
            )}
            {(voiceError || isRecording || isTranscribing) && (
              <output className="mb-2 text-xs text-kumo-subtle">
                {voiceError ??
                  (isRecording
                    ? "Recording... select stop when finished."
                    : "Transcribing audio...")}
              </output>
            )}
            {usingLocal && (
              <p className="mb-2 text-xs text-kumo-subtle">
                Voice input uses cloud transcription. Select a cloud model to
                enable it.
              </p>
            )}

            <div className="flex items-end gap-3 rounded-xl border border-kumo-line bg-kumo-base p-3 shadow-sm focus-within:ring-2 focus-within:ring-kumo-ring focus-within:border-transparent transition-shadow">
              {isRecording ? (
                <Button
                  type="button"
                  variant="primary"
                  shape="square"
                  aria-label="Stop recording"
                  icon={<StopIcon size={18} />}
                  onClick={stopRecording}
                  className="mb-0.5"
                />
              ) : (
                <Button
                  type="button"
                  variant="ghost"
                  shape="square"
                  aria-label="Start voice input"
                  icon={<MicrophoneIcon size={18} />}
                  onClick={startRecording}
                  disabled={
                    usingLocal || !connected || isStreaming || isTranscribing
                  }
                  className="mb-0.5"
                />
              )}
              <Button
                type="button"
                variant="ghost"
                shape="square"
                aria-label="Attach images"
                icon={<PaperclipIcon size={18} />}
                onClick={() => fileInputRef.current?.click()}
                disabled={!connected || isStreaming}
                className="mb-0.5"
              />
              <InputArea
                ref={textareaRef}
                value={input}
                onValueChange={setInput}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send();
                  }
                }}
                onInput={(e) => {
                  const el = e.currentTarget;
                  el.style.height = "auto";
                  el.style.height = `${el.scrollHeight}px`;
                }}
                onPaste={handlePaste}
                placeholder={
                  attachments.length > 0
                    ? "Add a message or send images..."
                    : "Send a message..."
                }
                disabled={!connected || isStreaming}
                rows={1}
                className="flex-1 ring-0! focus:ring-0! shadow-none! bg-transparent! outline-none! resize-none max-h-40"
              />
              {isStreaming ? (
                <Button
                  type="button"
                  variant="secondary"
                  shape="square"
                  aria-label="Stop generation"
                  icon={<StopIcon size={18} />}
                  onClick={stop}
                  className="mb-0.5"
                />
              ) : (
                <Button
                  type="submit"
                  variant="primary"
                  shape="square"
                  aria-label="Send message"
                  disabled={
                    (!input.trim() && attachments.length === 0) || !connected
                  }
                  icon={<PaperPlaneRightIcon size={18} />}
                  className="mb-0.5"
                />
              )}
            </div>
          </form>
          <div className="flex justify-center pb-3">
            <PoweredByCloudflare href="https://developers.cloudflare.com/agents/" />
          </div>
        </div>
      </div>
    </div>
  );
}

function DeleteSessionTask({
  sessionId,
  onDeleted,
  onError
}: {
  sessionId: string;
  onDeleted: (sessionId: string) => void;
  onError: (message: string) => void;
}) {
  const [connected, setConnected] = useState(false);
  const started = useRef(false);
  const agent = useAgent<ChatAgent>({
    agent: "ChatAgent",
    name: sessionId,
    onOpen: useCallback(() => setConnected(true), []),
    onError: useCallback(
      () => onError("Could not connect to the session."),
      [onError]
    )
  });

  useEffect(() => {
    if (connected) return;
    const timer = window.setTimeout(
      () => onError("Timed out connecting to the session."),
      15000
    );
    return () => window.clearTimeout(timer);
  }, [connected, onError]);

  useEffect(() => {
    if (!connected || started.current) return;
    started.current = true;
    agent.stub.deleteSessionData().then(
      () => onDeleted(sessionId),
      (error: unknown) =>
        onError(
          error instanceof Error ? error.message : "Session deletion failed."
        )
    );
  }, [agent, connected, onDeleted, onError, sessionId]);

  return null;
}

export default function App() {
  const [localEnabled, setLocalEnabled] = useState<boolean | null>(null);
  const [configError, setConfigError] = useState<string | null>(null);
  const [deletingSessionId, setDeletingSessionId] = useState<string | null>(
    null
  );
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [sessions, setSessions] = useState<ChatSession[]>(loadSessions);
  const [activeSessionId, setActiveSessionId] = useState(
    () =>
      localStorage.getItem(ACTIVE_SESSION_STORAGE_KEY) ??
      sessions[0]?.id ??
      "default"
  );

  const switchSession = useCallback((sessionId: string) => {
    setActiveSessionId(sessionId);
    localStorage.setItem(ACTIVE_SESSION_STORAGE_KEY, sessionId);
  }, []);

  const renameSession = useCallback(
    (sessionId: string) => {
      const session = sessions.find((item) => item.id === sessionId);
      if (!session) return;
      const name = window.prompt("Rename session", session.name)?.trim();
      if (!name) return;
      const nextSessions = sessions.map((item) =>
        item.id === sessionId ? { ...item, name } : item
      );
      setSessions(nextSessions);
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(nextSessions));
    },
    [sessions]
  );

  const changeModel = useCallback(
    (sessionId: string, modelId: AvailableChatModelId) => {
      const cloudModel = getChatModel(modelId);
      if (!localEnabled && !cloudModel) {
        throw new Error("Local Docker AI is not enabled.");
      }
      const nextSessions = sessions.map((session) =>
        session.id === sessionId
          ? localEnabled
            ? { ...session, devModelId: modelId }
            : { ...session, modelId: cloudModel?.id }
          : session
      );
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(nextSessions));
      setSessions(nextSessions);
    },
    [sessions, localEnabled]
  );

  const createSession = useCallback(() => {
    const id = newSessionId();
    const nextSession: ChatSession = {
      id,
      name: `Research ${sessions.length + 1}`,
      createdAt: Date.now()
    };
    const nextSessions = [...sessions, nextSession];
    setSessions(nextSessions);
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(nextSessions));
    switchSession(id);
  }, [sessions, switchSession]);

  const deleteSession = useCallback(
    (sessionId: string) => {
      const session = sessions.find((item) => item.id === sessionId);
      if (!session) return;
      if (
        !window.confirm(
          `Delete "${session.name}"? Its chat and agent state will be deleted and running research workflows will be stopped. Separate workflow records may remain.`
        )
      ) {
        return;
      }
      setDeleteError(null);
      setDeletingSessionId(sessionId);
    },
    [sessions]
  );

  const finishDeletingSession = useCallback(
    (sessionId: string) => {
      const { sessions: nextSessions, activeSessionId: nextActive } =
        removeSession(sessions, activeSessionId, sessionId, () => ({
          id: newSessionId(),
          name: "Research 1",
          createdAt: Date.now()
        }));
      try {
        localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(nextSessions));
        localStorage.setItem(ACTIVE_SESSION_STORAGE_KEY, nextActive);
      } catch (error) {
        setDeleteError(
          `Server data was deleted, but the browser session list could not be updated: ${
            error instanceof Error ? error.message : "Unknown error"
          }`
        );
        setDeletingSessionId(null);
        return;
      }
      setSessions(nextSessions);
      setActiveSessionId(nextActive);
      setDeletingSessionId(null);
    },
    [sessions, activeSessionId]
  );

  const handleDeleteError = useCallback((message: string) => {
    setDeleteError(message);
    setDeletingSessionId(null);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    async function loadRuntime() {
      try {
        const response = await fetch("/api/runtime", {
          signal: controller.signal,
          cache: "no-store"
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const config: unknown = await response.json();
        if (
          !config ||
          typeof config !== "object" ||
          !("localEnabled" in config) ||
          typeof config.localEnabled !== "boolean"
        ) {
          throw new Error("Invalid runtime configuration.");
        }
        setLocalEnabled(config.localEnabled);
      } catch (error) {
        if (!controller.signal.aborted) {
          setConfigError(
            error instanceof Error ? error.message : "Unknown error"
          );
        }
      }
    }
    void loadRuntime();
    return () => controller.abort();
  }, []);

  if (configError) {
    return (
      <div role="alert" className="p-6 text-kumo-danger">
        Could not load AI configuration: {configError}. Reload to retry.
      </div>
    );
  }
  if (localEnabled === null) {
    return <div className="p-6">Loading AI configuration...</div>;
  }

  return (
    <Toasty>
      <Suspense
        fallback={
          <div className="flex items-center justify-center h-screen text-kumo-inactive">
            Loading...
          </div>
        }
      >
        <Chat
          key={activeSessionId}
          sessionId={activeSessionId}
          sessions={sessions}
          localEnabled={localEnabled}
          onSwitchSession={switchSession}
          onCreateSession={createSession}
          onRenameSession={renameSession}
          onDeleteSession={deleteSession}
          onChangeModel={changeModel}
        />
        {deletingSessionId && (
          <>
            <DeleteSessionTask
              key={deletingSessionId}
              sessionId={deletingSessionId}
              onDeleted={finishDeletingSession}
              onError={handleDeleteError}
            />
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-kumo-elevated/80">
              <output>Deleting session...</output>
            </div>
          </>
        )}
        {deleteError && (
          <div
            role="alert"
            className="fixed bottom-4 right-4 z-50 rounded-lg border border-kumo-line bg-kumo-base p-4 text-kumo-danger shadow-lg"
          >
            Could not delete session: {deleteError}
            <button
              type="button"
              className="ml-3 underline"
              onClick={() => setDeleteError(null)}
            >
              Dismiss
            </button>
          </div>
        )}
      </Suspense>
    </Toasty>
  );
}
