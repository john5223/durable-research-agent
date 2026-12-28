import { createWorkersAI } from "workers-ai-provider";
import { callable, routeAgentRequest, type Schedule } from "agents";
import { getSchedulePrompt, scheduleSchema } from "agents/schedule";
import { AIChatAgent, type OnChatMessageOptions } from "@cloudflare/ai-chat";
import {
  convertToModelMessages,
  pruneMessages,
  stepCountIs,
  streamText,
  tool
} from "ai";
import { z } from "zod";
import {
  getChatModel,
  LOCAL_CHAT_MODEL,
  resolveRequestedChatModel
} from "./chat-models";
import { isLocalAIEnabled, localGemma } from "./local-ai";
import { terminateSessionWorkflows } from "./session-workflows";

export class ChatAgent extends AIChatAgent<Env> {
  private deletingSession = false;
  private readonly pendingWorkflowStarts = new Set<Promise<string>>();
  maxPersistedMessages = 100;
  chatRecovery = true;
  initialState = {
    workflowStatus: "idle",
    workflowId: null as string | null,
    task: null as string | null,
    progress: null as unknown,
    result: null as unknown
  };
  // Wait for MCP connections to be re-established after hibernation before
  // processing a message, so MCP tools aren't intermittently missing.
  waitForMcpConnections = true;

  onStart() {
    // Configure OAuth popup behavior for MCP servers that require authentication
    this.mcp.configureOAuthCallback({
      customHandler: (result) => {
        if (result.authSuccess) {
          return new Response("<script>window.close();</script>", {
            headers: { "content-type": "text/html" },
            status: 200
          });
        }
        return new Response(
          `Authentication Failed: ${result.authError || "Unknown error"}`,
          { headers: { "content-type": "text/plain" }, status: 400 }
        );
      }
    });
  }

  @callable()
  async addServer(name: string, url: string) {
    return await this.addMcpServer(name, url);
  }

  @callable()
  async removeServer(serverId: string) {
    await this.removeMcpServer(serverId);
  }

  @callable()
  async deleteSessionData() {
    if (this.deletingSession)
      throw new Error("Session deletion is in progress.");
    this.deletingSession = true;
    this.abortAllRequests("Session is being deleted.");
    try {
      await Promise.all(this.pendingWorkflowStarts);
      await terminateSessionWorkflows(this);
      await this.destroy();
    } catch (error) {
      this.deletingSession = false;
      throw error;
    }
  }

  async onChatMessage(_onFinish: unknown, options?: OnChatMessageOptions) {
    if (this.deletingSession)
      throw new Error("Session deletion is in progress.");
    const requestedModel = options?.body?.model;
    const localEnabled = isLocalAIEnabled(this.env);
    const selectedModel = resolveRequestedChatModel(
      requestedModel,
      localEnabled
    );
    const useLocal = selectedModel.id === LOCAL_CHAT_MODEL.id;
    console.info(
      "Chat inference:",
      useLocal ? "Docker Model Runner" : "Workers AI",
      selectedModel.id
    );
    const mcpTools = this.mcp.getAITools();
    const model = useLocal
      ? localGemma()
      : createWorkersAI({ binding: this.env.AI })(selectedModel.id, {
          sessionAffinity: this.sessionAffinity
        });

    const result = streamText({
      model,
      system: `You are a durable research agent that compares GitHub repositories. This chat request is using ${useLocal ? `the local Docker Model Runner model ${LOCAL_CHAT_MODEL.id} on the app's host` : `the Cloudflare Workers AI model ${selectedModel.id}`}. Describe the current chat model and hosting accurately when asked; do not infer your hosting from your training.

When the user asks for research or a comparison, use the startResearch tool to launch the durable workflow. Summarize the workflow status and final result clearly.

${getSchedulePrompt({ date: new Date() })}

If the user asks to schedule a task, use the schedule tool to schedule the task.`,
      // Prune old tool calls and reasoning to save tokens on long conversations
      messages: pruneMessages({
        messages: await convertToModelMessages(this.messages),
        toolCalls: "before-last-2-messages",
        reasoning: "before-last-message"
      }),
      tools: {
        // MCP tools from connected servers
        ...mcpTools,

        getResearchStatus: tool({
          description:
            "Get the status and final output of a previously started durable research workflow.",
          inputSchema: z.object({
            instanceId: z
              .string()
              .describe("Workflow instance ID returned by startResearch")
          }),
          execute: async ({ instanceId }) => {
            const status = await this.getWorkflowStatus(
              "RESEARCH_WORKFLOW",
              instanceId
            );
            return status;
          }
        }),

        startResearch: tool({
          description:
            "Start a durable GitHub repository research workflow for the user's task.",
          inputSchema: z.object({
            task: z.string().describe("Repository comparison or research task")
          }),
          execute: async ({ task }) => {
            if (this.deletingSession) {
              throw new Error("Session deletion is in progress.");
            }
            const start = this.runWorkflow("RESEARCH_WORKFLOW", {
              task,
              modelId: selectedModel.id
            });
            this.pendingWorkflowStarts.add(start);
            let instanceId: string;
            try {
              instanceId = await start;
            } finally {
              this.pendingWorkflowStarts.delete(start);
            }
            if (this.deletingSession)
              throw new Error("Session deletion is in progress.");
            this.setState({
              workflowStatus: "running",
              workflowId: instanceId,
              task
            });
            return {
              instanceId,
              status: "started"
            };
          }
        }),

        // Server-side tool: runs automatically on the server
        getWeather: tool({
          description: "Get the current weather for a city",
          inputSchema: z.object({
            city: z.string().describe("City name")
          }),
          execute: async ({ city }) => {
            // Replace with a real weather API in production
            const conditions = ["sunny", "cloudy", "rainy", "snowy"];
            const temp = Math.floor(Math.random() * 30) + 5;
            return {
              city,
              temperature: temp,
              condition:
                conditions[Math.floor(Math.random() * conditions.length)],
              unit: "celsius"
            };
          }
        }),

        // Client-side tool: no execute function — the browser handles it
        getUserTimezone: tool({
          description:
            "Get the user's timezone from their browser. Use this when you need to know the user's local time.",
          inputSchema: z.object({})
        }),

        // Approval tool: requires user confirmation before executing
        calculate: tool({
          description:
            "Perform a math calculation with two numbers. Requires user approval for large numbers.",
          inputSchema: z.object({
            a: z.number().describe("First number"),
            b: z.number().describe("Second number"),
            operator: z
              .enum(["+", "-", "*", "/", "%"])
              .describe("Arithmetic operator")
          }),
          needsApproval: async ({ a, b }) =>
            Math.abs(a) > 1000 || Math.abs(b) > 1000,
          execute: async ({ a, b, operator }) => {
            const ops: Record<string, (x: number, y: number) => number> = {
              "+": (x, y) => x + y,
              "-": (x, y) => x - y,
              "*": (x, y) => x * y,
              "/": (x, y) => x / y,
              "%": (x, y) => x % y
            };
            if (operator === "/" && b === 0) {
              return { error: "Division by zero" };
            }
            return {
              expression: `${a} ${operator} ${b}`,
              result: ops[operator](a, b)
            };
          }
        }),

        scheduleTask: tool({
          description:
            "Schedule a task to be executed at a later time. Use this when the user asks to be reminded or wants something done later.",
          inputSchema: scheduleSchema,
          execute: async ({ when, description }) => {
            if (when.type === "no-schedule") {
              return "Not a valid schedule input";
            }
            const input =
              when.type === "scheduled"
                ? when.date
                : when.type === "delayed"
                  ? when.delayInSeconds
                  : when.type === "cron"
                    ? when.cron
                    : null;
            if (!input) return "Invalid schedule type";
            try {
              this.schedule(input, "executeTask", description, {
                idempotent: true
              });
              return `Task scheduled: "${description}" (${when.type}: ${input})`;
            } catch (error) {
              return `Error scheduling task: ${error}`;
            }
          }
        }),

        getScheduledTasks: tool({
          description: "List all tasks that have been scheduled",
          inputSchema: z.object({}),
          execute: async () => {
            const tasks = this.getSchedules();
            return tasks.length > 0 ? tasks : "No scheduled tasks found.";
          }
        }),

        cancelScheduledTask: tool({
          description: "Cancel a scheduled task by its ID",
          inputSchema: z.object({
            taskId: z.string().describe("The ID of the task to cancel")
          }),
          execute: async ({ taskId }) => {
            try {
              this.cancelSchedule(taskId);
              return `Task ${taskId} cancelled.`;
            } catch (error) {
              return `Error cancelling task: ${error}`;
            }
          }
        })
      },
      stopWhen: stepCountIs(20),
      abortSignal: options?.abortSignal
    });

    return result.toUIMessageStreamResponse();
  }

  async executeTask(description: string, _task: Schedule<string>) {
    // Do the actual work here (send email, call API, etc.)
    console.log(`Executing scheduled task: ${description}`);

    // Notify connected clients via a broadcast event.
    // We use broadcast() instead of saveMessages() to avoid injecting
    // into chat history — that would cause the AI to see the notification
    // as new context and potentially loop.
    this.broadcast(
      JSON.stringify({
        type: "scheduled-task",
        description,
        timestamp: new Date().toISOString()
      })
    );
  }

  async onWorkflowProgress(
    _workflowName: string,
    instanceId: string,
    progress: unknown
  ) {
    this.setState({
      workflowStatus: "running",
      workflowId: instanceId,
      progress
    });
  }

  async onWorkflowComplete(
    _workflowName: string,
    instanceId: string,
    result?: unknown
  ) {
    this.setState({
      workflowStatus: "complete",
      workflowId: instanceId,
      progress: null,
      result
    });
  }
}

export default {
  async fetch(request: Request, env: Env) {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/api/runtime") {
      return Response.json(
        { localEnabled: isLocalAIEnabled(env) },
        { headers: { "Cache-Control": "no-store" } }
      );
    }
    if (request.method === "POST" && url.pathname === "/api/transcribe") {
      if (
        isLocalAIEnabled(env) &&
        !getChatModel(request.headers.get("X-Chat-Model"))
      ) {
        return Response.json(
          { error: "Select a cloud model to use cloud transcription." },
          { status: 403 }
        );
      }
      if (request.headers.get("content-length")) {
        const contentLength = Number(request.headers.get("content-length"));
        if (contentLength > 10 * 1024 * 1024) {
          return Response.json(
            { error: "Recording is too large. Keep the message under 10 MB." },
            { status: 413 }
          );
        }
      }

      try {
        const audio = await request.arrayBuffer();
        if (audio.byteLength === 0) {
          return Response.json(
            { error: "No audio was received." },
            { status: 400 }
          );
        }

        const bytes = new Uint8Array(audio);
        let binary = "";
        for (let offset = 0; offset < bytes.length; offset += 0x8000) {
          binary += String.fromCharCode(
            ...bytes.subarray(offset, offset + 0x8000)
          );
        }
        const base64 = btoa(binary);
        const result = await env.AI.run("@cf/openai/whisper-large-v3-turbo", {
          audio: base64,
          task: "transcribe",
          vad_filter: true
        });
        const text =
          typeof result === "object" &&
          result !== null &&
          "text" in result &&
          typeof result.text === "string"
            ? result.text.trim()
            : "";
        return Response.json({ text });
      } catch (error) {
        console.error("Voice transcription failed:", error);
        return Response.json(
          {
            error:
              error instanceof Error
                ? `Speech transcription failed: ${error.message}`
                : "Speech transcription failed."
          },
          { status: 500 }
        );
      }
    }

    return (
      (await routeAgentRequest(request, env)) ||
      new Response("Not found", { status: 404 })
    );
  }
} satisfies ExportedHandler<Env>;

export { ResearchWorkflow } from "./workflow";
