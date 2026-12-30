# Durable Research Agent

An AI-powered Cloudflare application with chat, voice input and spoken responses, selectable local and cloud AI models, durable workflows, and persistent state.

## Demo screenshot

![Durable Research Agent responding to "What's the weather in Paris?"](./screenshots/weather-paris.png)

> The weather response shown uses sample data from the demo tool; it is not a live forecast.

## Features

- Persistent real-time chat backed by Durable Objects
- Workers AI synthesis with no third-party model key
- Durable GitHub search and repository-detail steps
- Automatic retry and checkpointed workflow execution
- Live progress updates broadcast to the browser
- Persistent workflow status and final results
- Voice input with Workers AI Whisper transcription
- Optional spoken assistant responses through browser text-to-speech
- Choose and preview available Google browser voices for spoken responses.
  The automatic choice prefers Google UK English Female, then another Google
  voice, and falls back to a device voice if no Google voice is available.
  Voice availability depends on your browser; online voices may send text to
  their provider.
- Multiple browser-created research sessions, isolated by Durable Object name
- Move the desktop session sidebar to the left or right; the choice is saved
  in this browser.
- Rename or delete sessions; deletion stops active research workflows and clears
  their agent and chat state. Separate Cloudflare Workflow records may remain.
- Per-session selection of supported Workers AI chat models with published token rates
- Tool approval and scheduled-task patterns from the Agents Starter

## Run locally

Cloudflare authentication is required because this project uses the Workers AI remote binding.

```bash
npx wrangler login
npm install
npm run dev
```

Open the local URL printed by Vite.

The chat model selector shows Cloudflare's published USD rates per million input
and output tokens, checked on 2026-12-28. These are usage rates, not a per-chat
estimate: Workers AI includes 10,000 Neurons per day across models, and paid
usage above that allowance is billed in Neurons. Rates can change; consult the
[current pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/).
Workflow analysis uses Llama 3.3 70B separately; transcription and other
Cloudflare resources may also incur charges. The selected model is saved with
the session list in this browser, not synchronized across devices.

### Local Docker Gemma

For local development, enable Docker Model Runner's host TCP endpoint and ensure
`docker.io/ai/gemma4:E4B` appears in `docker model ls`. Add
`LOCAL_AI_ENABLED=true` to the ignored `.dev.vars` file, then restart
`npm run dev`. The app connects to
`http://127.0.0.1:12434/engines/v1` and defaults each session to local Gemma.
Local chat and research analysis do not call Workers AI. Keep the model endpoint
private: Docker Model Runner does not require authentication by default.

Cloud models remain available in the selector; selecting one opts that session
into cloud inference and its displayed rates. Cloud research analysis uses the
separate Llama 3.3 model described below. Voice input uses Workers AI
transcription and is disabled while local Gemma is selected; browser speech
output remains available. Other Cloudflare services and local computing may
still have costs. The local option is not a deployed-Worker connection and
requires the Docker service on the same host as the local Worker.

Example prompt:

```text
Compare open-source LLM projects suitable for a small Cloudflare agent.
```

## Voice

Select the microphone button to record a spoken question. Recording is stopped
with the stop button, then the audio is sent to the authenticated Workers AI
`@cf/openai/whisper-large-v3-turbo` transcription model. The transcript is
submitted as a normal chat message.

Select the speaker button to turn browser text-to-speech replies on or off.
Spoken replies use the browser's `SpeechSynthesis` voice; no separate TTS service
is configured. Microphone audio is limited to 10 MB and is not persisted by the
app.

## Build

```bash
npm run types
npm run check
npm run dev
```

## Deploy

```bash
npm run deploy
```

The deploy command runs Vite, creates the production asset bundle, and uses
`wrangler deploy` to deploy the Worker. Cloudflare uses `wrangler.jsonc` to
create or bind the `AI`, `ChatAgent` Durable Object, and `RESEARCH_WORKFLOW`
resources. The static application is served from the assets directory.

After deployment, Cloudflare provides a `workers.dev` URL unless a custom
domain is configured. Add that URL and the public repository URL to project
documentation. Public deployment requires explicit approval and should be
checked against account billing and free-plan usage first.

## Quick start

```bash
npx create-cloudflare@latest --template cloudflare/agents-starter
cd agents-starter
npm install
npm run dev
```

> **Cloudflare authentication is required to run locally.** This template uses
> Workers AI with `"ai": { "remote": true }` in `wrangler.jsonc`, and Workers AI
> has no local simulator — so `npm run dev` opens a remote proxy session against
> Cloudflare and needs you to be authenticated. Either run `wrangler login` once
> in an interactive terminal, or set a `CLOUDFLARE_API_TOKEN` environment
> variable (e.g. in a `.env` file). No third-party (OpenAI/Anthropic) key is
> needed, but a Cloudflare login is.

Open [http://localhost:5173](http://localhost:5173) to see your agent in action.

Try these prompts to see the different features:

- **"What's the weather in Paris?"** — server-side tool (runs automatically)
- **"What timezone am I in?"** — client-side tool (browser provides the answer)
- **"Calculate 5000 \* 3"** — approval tool (asks you before running)
- **"Remind me in 5 minutes to take a break"** — scheduling
- **Drop an image and ask "What's in this image?"** — vision (image understanding)

## Project structure

```
src/
  server.ts    # Chat agent with tools and scheduling
  app.tsx      # Chat UI built with Kumo components
  client.tsx   # React entry point
  styles.css   # Tailwind + Kumo styles
```

## What's included

- **AI Chat** — Streaming responses powered by Workers AI via `AIChatAgent`
- **Image input** — Drag-and-drop, paste, or click to attach images for vision-capable models
- **Three tool patterns** — server-side auto-execute, client-side (browser), and human-in-the-loop approval
- **Scheduling** — one-time, delayed, and recurring (cron) tasks
- **Reasoning display** — shows model thinking as it streams, collapses when done
- **Debug mode** — toggle in the header to inspect raw message JSON for each message
- **Kumo UI** — Cloudflare's design system with dark/light mode
- **Real-time** — WebSocket connection with automatic reconnection and message persistence

## Making it your own

### Name your project

Update the name in `package.json` and `wrangler.jsonc` — the `name` in `wrangler.jsonc` becomes your deployed Worker's URL (`<name>.<subdomain>.workers.dev`).

### Change the system prompt

Edit the `system` string in `server.ts` to give your agent a different personality or focus area. This is the most impactful single change you can make.

### Replace the demo tools with real ones

The starter ships with demo tools (`getWeather` returns random data, `calculate` does basic arithmetic). Replace them with real implementations:

```ts
// In server.ts, replace a demo tool with a real API call:
getWeather: tool({
  description: "Get the current weather for a city",
  inputSchema: z.object({ city: z.string() }),
  execute: async ({ city }) => {
    const res = await fetch(`https://api.weather.example/${city}`);
    return res.json();
  }
}),
```

### Add your own tools

Add new tools to the `tools` object in `server.ts`. There are three patterns:

```ts
// Auto-execute: runs on the server, no user interaction
myTool: tool({
  description: "...",
  inputSchema: z.object({ /* ... */ }),
  execute: async (input) => { /* return result */ }
}),

// Client-side: no execute function, browser provides the result
// Handle it in app.tsx via the onToolCall callback
browserTool: tool({
  description: "...",
  inputSchema: z.object({ /* ... */ })
}),

// Approval: add needsApproval to gate execution
sensitiveTool: tool({
  description: "...",
  inputSchema: z.object({ /* ... */ }),
  needsApproval: async (input) => true, // or conditional logic
  execute: async (input) => { /* runs after approval */ }
}),
```

### Customize scheduled task behavior

When a scheduled task fires, `executeTask` runs on the server. It does its work and then uses `this.broadcast()` to notify connected clients (shown as a toast notification in the UI). Replace it with your own logic:

```ts
async executeTask(description: string, task: Schedule<string>) {
  // Do the actual work
  await sendEmail({ to: "user@example.com", subject: description });

  // Notify connected clients
  this.broadcast(
    JSON.stringify({ type: "scheduled-task", description, timestamp: new Date().toISOString() })
  );
}
```

> **Why `broadcast()` instead of `saveMessages()`?** Injecting into chat history can cause the AI to see the notification as new context and re-trigger the same task in a loop. `broadcast()` sends a one-off event that the client displays separately from the conversation.

### Remove scheduling

If you don't need scheduling, remove `scheduleTask`, `getScheduledTasks`, and `cancelScheduledTask` from the tools object, the `executeTask` method, and the schedule-related imports (`getSchedulePrompt`, `scheduleSchema`, `Schedule`).

### Add state beyond chat messages

Use `this.setState()` and `this.state` for real-time state that syncs to all connected clients. See [Store and sync state](https://developers.cloudflare.com/agents/api-reference/store-and-sync-state/).

### Add callable methods

Expose agent methods as typed RPC that your client can call directly:

```ts
import { callable } from "agents";

export class ChatAgent extends AIChatAgent<Env> {
  @callable()
  async getStats() {
    return { messageCount: this.messages.length };
  }
}

// Client-side:
const stats = await agent.call("getStats");
```

See [Callable methods](https://developers.cloudflare.com/agents/api-reference/callable-methods/).

### Connect to MCP servers

Add external tools from MCP servers:

```ts
async onChatMessage(onFinish, options) {
  // Connect to an MCP server
  await this.mcp.connect("https://my-mcp-server.example/sse");

  const result = streamText({
    // ...
    tools: {
      ...myTools,
      ...this.mcp.getAITools() // Include MCP tools
    }
  });
}
```

See [MCP Client API](https://developers.cloudflare.com/agents/api-reference/mcp-client-api/).

## Use a different AI model provider

The starter uses [Workers AI](https://developers.cloudflare.com/workers-ai/) by default (no API key needed). To use a different provider:

### OpenAI

```bash
npm install @ai-sdk/openai
```

```ts
// In server.ts, replace the model:
import { openai } from "@ai-sdk/openai";

// Inside onChatMessage:
const result = streamText({
  model: openai("gpt-5.2")
  // ...
});
```

Create a `.env` file with your API key:

```
OPENAI_API_KEY=your-key-here
```

### Anthropic

```bash
npm install @ai-sdk/anthropic
```

```ts
import { anthropic } from "@ai-sdk/anthropic";

const result = streamText({
  model: anthropic("claude-sonnet-4-20250514")
  // ...
});
```

Create a `.env` file with your API key:

```
ANTHROPIC_API_KEY=your-key-here
```

## Deploy

```bash
npm run deploy
```

Your agent is live on Cloudflare's global network. Messages persist in SQLite, streams resume on disconnect, and the agent hibernates when idle.

## Learn more

- [Agents SDK documentation](https://developers.cloudflare.com/agents/)
- [Build a chat agent tutorial](https://developers.cloudflare.com/agents/getting-started/build-a-chat-agent/)
- [Chat agents API reference](https://developers.cloudflare.com/agents/api-reference/chat-agents/)
- [Workers AI models](https://developers.cloudflare.com/workers-ai/models/)

## License

MIT
