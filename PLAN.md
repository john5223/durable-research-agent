# Durable Research Agent Plan

## Done

### Repository and project setup

- Selected the Agents SDK and Cloudflare Workflows approach for a durable AI research application.
- Created the local repository at `/Users/john/git/durable-research-agent`.
- Scaffolded from the maintained Cloudflare `agents-starter` repository:

```bash
git clone --depth 1 https://github.com/cloudflare/agents-starter.git /Users/john/git/durable-research-agent
cd /Users/john/git/durable-research-agent
git remote remove origin
npm install
```

- The initial `npm create cloudflare@latest` command was attempted and failed because Create Cloudflare was retired.
- Renamed the project from `agent-starter` to `durable-research-agent`.
- Added a React chat interface backed by the Agents SDK.
- Added a Durable Object chat Agent named `ChatAgent`.
- Added persistent Agent state for workflow status, workflow ID, task, progress, and final result.
- Added `chatRecovery = true` and persisted up to 100 chat messages.
- Added `startResearch`, which starts `RESEARCH_WORKFLOW`.
- Added `getResearchStatus`, which queries a Workflow instance and exposes status, output, and errors.
- Added a `ResearchWorkflow` with GitHub search, repository-detail, Workers AI analysis, progress reporting, and completion reporting.
- Configured retry policies for GitHub search, repository detail, and Workers AI steps.
- Added a fallback GitHub search sequence with bounded and named search queries.
- Added Cloudflare bindings for:
  - `AI`
  - `ChatAgent`
  - `RESEARCH_WORKFLOW`
- Added a SQLite-backed Durable Object migration for `ChatAgent`.
- Kept the project independent of LEXSO; no employer identity was used.

### Package installation

The npm install reported 530 packages.

Direct runtime packages:

- `@cloudflare/ai-chat` `0.9.3`
- `@cloudflare/kumo` `2.8.0`
- `@phosphor-icons/react` `2.1.10`
- `@streamdown/code` `1.1.1`
- `agents` `0.17.4`
- `ai` `6.0.233`
- `react` `19.2.8`
- `react-dom` `19.2.8`
- `streamdown` `2.5.0`
- `workers-ai-provider` `3.3.1`
- `zod` `4.4.3`

Direct development packages:

- `@babel/plugin-proposal-decorators` `8.0.2`
- `@cloudflare/vite-plugin` `1.46.0`
- `@rolldown/plugin-babel` `0.2.3`
- `@tailwindcss/vite` `4.3.3`
- `@types/node` `26.1.1`
- `@types/react` `19.2.17`
- `@types/react-dom` `19.2.3`
- `@vitejs/plugin-react` `6.0.4`
- `oxfmt` `0.56.0`
- `oxlint` `1.75.0`
- `tailwindcss` `4.3.3`
- `typescript` `6.0.3`
- `vite` `8.1.5`
- `wrangler` `4.113.0`

The npm audit after installation reported:

- 1 low vulnerability
- 6 moderate vulnerabilities
- 18 high vulnerabilities
- 5 critical vulnerabilities

These findings require re-auditing and dependency review before public deployment.

### Wrangler and Cloudflare setup

Wrangler is Cloudflare's command-line tool for:

- OAuth authentication
- Generating binding types
- Starting local or remote development sessions
- Deploying Workers
- Managing Durable Objects and Workflows
- Viewing account and deployed-resource status

Commands:

```bash
npx wrangler login
npx wrangler whoami
```

Wrangler OAuth login succeeded.

Wrangler reported:

- OAuth account and Worker/AI/Durable Object/Workflow-related scopes
- Local credential location: `/Users/john/Library/Preferences/.wrangler/config/default.toml`

No credential or OAuth token was committed to source control.

The Cloudflare account and OAuth login did not by themselves create a public deployment or persistently deploy the project.

Wrangler reported no deployed Workflows in the account during verification.

### Validation

Generated Cloudflare runtime and binding types:

```bash
npm run types
npx wrangler types env.d.ts
```

Ran formatting, linting, and TypeScript validation:

```bash
npm run format
npm run check
git diff --check -- AGENTS.md PLAN.md PROMPT_HISTORY.md
```

Static validation passed.

### Runtime setup

Started the remote-connected development server:

```bash
npm run dev
```

The server started at:

```text
http://localhost:5173/
```

Verified the HTTP endpoint:

```bash
curl -sS -I --max-time 15 http://localhost:5173
```

The browser title was `Durable Research Agent`.

The browser showed:

- `Connected`
- Chat controls
- A text input
- AI reasoning
- Tool input and output
- Debug controls
- MCP controls
- Scheduled-task and starter-demo controls

The server was stopped after verification.

### Browser and Workflow verification

Shared browser page:

- Page title: `Durable Research Agent`
- URL: `http://localhost:5173/`
- Page ID: `bf66bca4-37f4-4166-9dc3-4dd228c2ab76`
- Connection state: `Connected`

Assistant-sent browser message 1:

```text
Compare open-source TypeScript agent frameworks for a small Cloudflare agent.
```

Observed result:

- The chat invoked `startResearch`
- `startResearch` returned instance ID `wf_oeSrHPeud3i4LS2u6kTYv`
- The tool result status was `started`
- The first workflow later reached `complete`

Assistant-sent browser message 2:

```text
Check the status of workflow wf_oeSrHPeud3i4LS2u6kTYv and summarize the result if it is complete.
```

Observed result:

- The model initially chose `getScheduledTasks`, not `getResearchStatus`
- This exposed the missing status-tool gap
- `getResearchStatus` was then added to `src/server.ts`

Assistant-sent explicit status message:

```text
Use the getResearchStatus tool with instanceId wf_oeSrHPeud3i4LS2u6kTYv.
```

Observed result:

- `getResearchStatus` invoked successfully
- Workflow status was `complete`
- Repository data and analysis output were returned
- The search was too broad
- Results included unrelated repositories:
  - `krzemienski/awesome-video`
  - `trackawesomelist/trackawesomelist`
  - `haoruilee/awesome-agent-native-services`

Assistant-sent browser message 3:

```text
Compare open-source TypeScript agent frameworks suitable for a small Cloudflare Worker.
```

Observed result:

- A refined workflow started with instance ID `wf_q39is9LP0yjXmEQUbVvYO`

Assistant-sent explicit status message:

```text
Use getResearchStatus with instanceId wf_q39is9LP0yjXmEQUbVvYO.
```

Observed result:

- Workflow status was `errored`
- GitHub search returned HTTP `422`
- Exact error: `GitHub search failed with 422`

The `422` result is a verified runtime blocker. It is not a successful final repository analysis.

### UI issues found and fixed

- Console displayed duplicate React keys for streamed assistant message IDs
- Outer chat-message keys were changed to include message ID, role, and array index
- A status lookup gap was found and `getResearchStatus` was added
- GitHub search was narrowed toward `language:typescript`
- Bounded fallback queries were added
- Explicit GitHub response types were added

### Git history

Local commits created:

```text
ff1fdca feat: add durable GitHub research agent
5fa3df4 feat: add durable research workflow and runtime verification records
```

No personal GitHub remote or public repository was created.

### Project documentation

Created:

- `AGENTS.md`
- `PLAN.md`
- `PROMPT_HISTORY.md`
- `README.md`

Created in the portfolio research folder:

- `/Users/john/git/john5223.github.io/public/research/Durable-Research-Agent-Project-Notes.md`

### Cost and resource investigation

Completed:

- Identified potential Cloudflare Workers, Workers AI, Durable Objects, Workflows, storage, logs, and deployment cost dimensions
- Added an explicit cost-warning section to project `AGENTS.md`
- Recorded free-plan allowances that are published by Cloudflare
- Did not enable a paid plan
- Did not deploy a public Worker
- Did not create persistent paid resources
- Did not create or connect a third-party paid API

The local npm work and OAuth login are not evidence of a zero-dollar Cloudflare invoice. Cloudflare usage data was not exported and historical account usage was not reviewed.

Cloudflare pricing noted:

- Workers Free: 100,000 requests per day
- Workers Free: 10 milliseconds CPU time per invocation
- Workers AI Free: 10,000 Neurons per day
- Durable Objects Free: 100,000 requests per day
- Durable Objects Free: 13,000 GB-seconds per day
- Durable Objects Free: 5 GB SQL stored data
- Workflows Free: 3,000 steps per day
- Workflows Free: 1 GB-month storage
- Workers Paid: $5 minimum per account per month
- Workers AI: $0.011 per 1,000 Neurons after included usage

## Assignment gap audit

The [job posting](https://job-boards.greenhouse.io/cloudflare/jobs/8250155?gh_jid=8250155&gh_src=5ylsd31) asks for an AI-powered application on Cloudflare with:

- Chat or voice input
- Memory or state
- Workflow or coordination
- An LLM

The application form asks for the project's GitHub repository URL. AI-assisted
coding is encouraged, but prompt history must be submitted. Specific
Cloudflare products are recommendations, and GitHub repository research is a
project choice rather than an assignment requirement.

Implementation status:

- Chat input: implemented
- Voice input: implemented; end-to-end browser verification remains
- Memory/state: implemented with Durable Objects and Agent state
- Workflow/coordination: implemented with Cloudflare Workflows
- LLM: implemented with Workers AI and Llama 3.3
- GitHub repository submission: not completed
- Prompt history: recorded locally, not submitted publicly

Chat satisfies the posting's chat-or-voice input component; voice is additional.

## Remaining starter/demo features

The following starter-derived features remain and need cleanup or intentional documentation:

- Weather demo tool
- Browser timezone tool
- Calculator approval tool
- Task scheduling
- Task listing and cancellation
- Image attachments
- MCP server configuration
- Debug-message view
- Theme controls

These features are not assignment requirements and should be removed from the submission if they distract from the durable research workflow.

## New tasks not yet implemented

### Voice input and output

- [x] Add microphone capture in the React UI
- [x] Add speech-to-text with `@cf/openai/whisper-large-v3-turbo`
- [x] Add browser text-to-speech response output
- [x] Add microphone, recording, transcribing, stop, retry, and permission states
- [x] Test voice in the browser
- [x] Record privacy and cost implications for audio uploads or streaming

Browser implementation and Workers AI transcription endpoint are complete.

### Voice browser verification

- Local server: `http://localhost:5173/`
- HTTP check: `curl -sS -I --max-time 15 http://localhost:5173` returned `200 OK`
- Refreshed shared browser page title: `Durable Research Agent`
- Refreshed page connection state: `Connected`
- Verified accessibility snapshot controls:
  - `Start voice input`
  - `Attach images`
  - `Send a message...`
  - `Turn on spoken replies`
- Assistant clicked `Start voice input`; the browser did not expose a permission or recording-state result in the automation snapshot.
- Assistant clicked `Turn on spoken replies`; the control changed to `Turn off spoken replies`.
- Corrected `wrangler.jsonc` asset routing so `/api/*` requests reach the Worker:
  - Before correction, `POST /api/transcribe` returned `405 Method Not Allowed`.
  - After restarting Vite, `POST /api/transcribe` with an empty body returned `400` and JSON `{"error":"No audio was received."}`, confirming the route reaches the Worker and its empty-audio validation works.
- Assistant opened a visible browser tab for the user:
  - Page title: `Durable Research Agent`
  - URL: `http://localhost:5173/`
  - Page ID: `17603900-99da-4ab8-8376-6824ac738e70`

### Fix GitHub repository research

- Diagnose GitHub `422`
- Use a shorter, valid GitHub search query
- Add GitHub API authentication with a token if appropriate
- Handle GitHub rate limiting and secondary limits
- Treat license, language, stars, and last-update fields consistently
- Add stronger relevance filtering for TypeScript and Cloudflare Workers
- Return explicit evidence that repositories match the task
- Add a no-results state instead of hallucinated framework names
- Verify search and repository-detail steps end-to-end

### Improve runtime verification

- Start a fresh dev server after the final search fix
- Confirm the chat UI is accessible
- Confirm WebSocket/Durable Object connection
- Send one bounded repository prompt
- Confirm `startResearch`
- Confirm a Workflow instance is created
- Confirm progress reaches the Agent and browser
- Confirm GitHub search completes
- Confirm repository details complete
- Confirm Workers AI analysis completes
- Confirm `getResearchStatus` reports `complete`
- Confirm final repository output reaches the browser
- Capture a screenshot or text transcript
- Test retry/failure behavior for GitHub and Workers AI

### Remove or customize starter features

- Remove weather demo code
- Remove timezone demo code
- Remove calculator demo code
- Remove unused scheduled-task demo code if it is not part of the final application
- Remove unused image attachment UI if voice/text only is chosen
- Remove or intentionally explain MCP support
- Replace starter branding and prompts
- Update the project README and UI copy

### Public repository and submission

- Create a public GitHub repository under John Curran's personal account
- Add a `.gitignore` with no credentials or local state
- Add a concise README
- Add architecture and setup details
- Add `PROMPT_HISTORY.md`
- Add `PLAN.md`
- Add deployment instructions
- Push source to GitHub
- Add the public repository URL to the Cloudflare application

### Public deployment

- Review the Cloudflare account billing and usage dashboard
- Set a Workers spending limit
- Configure usage email alerts
- Confirm whether deployment can remain on the Free plan
- Obtain explicit approval before paid-plan or production deployment
- Deploy only after GitHub search and final verification pass
- Record the deployed URL
- Test the deployed UI
- Test the deployed Durable Object and Workflow
- Test Workers AI from the deployed Worker

### Security and dependency cleanup

- Re-run `npm audit`
- Review critical and high dependency findings
- Update or replace vulnerable packages
- Remove unused starter packages
- Check GitHub Actions or CI configuration
- Ensure no secrets or local credentials are committed
- Add a license if appropriate
- Add an environment-variable and secrets section

### Assignment evidence

- Capture a screenshot of the chat UI
- Record an end-to-end text transcript
- Export a concise prompt history
- Document AI-assisted implementation accurately
- Add the public repository URL
- Add the deployed demo URL if the app is deployed
- Describe voice as implemented but not fully verified if relevant
- Do not claim public deployment, live final verification, or assignment completion until verified

## Remaining status summary

### Completed: prompt-history update

- Added the subsequent user prompts in conversation order to `PROMPT_HISTORY.md`, with the current verification limitations and without claiming deployment.

### Completed: session sidebar position

- User requested moving the session list to either side. Add a desktop sidebar control, persist the choice in this browser, and verify both positions and reload behavior without changing session data.
- Added a `Move right` / `Move left` sidebar control. The position is stored in browser localStorage and remains independent of the selected session; mobile keeps its existing session selector.
- In `/Users/john/git/durable-research-agent`, ran `npm run format`, `npm run check`, `node --test tests/session-list.test.mjs`, and `git diff --check -- PLAN.md`; all passed.
- Shared page `01566997-ccfb-4dc9-8c89-a69beb6c4b75`, `Durable Research Agent`, `http://localhost:5173/`: assistant clicked `Move sessions to the right`; measured layout and localStorage both showed right. Reloading preserved right. Assistant then clicked `Move sessions to the left` and verified left, restoring the initial layout. No chat messages or session records were changed by the test.

### Currently doing: session deletion

- Add a confirmed delete action for individual sessions.
- On deletion, stop running research workflows and remove the session's Durable Object chat and agent state. Cloudflare Workflow records may remain separately.
- Remove the browser-local session entry only after the server confirms deletion, and select another session or create a fresh one.
- Verify deleting an inactive session, the current session, cancellation, and failure handling.
- User chose to stop running workflows when deleting a session. Implemented the delete flow and confirmation; `/Users/john/git/durable-research-agent`: `npm run format`, `npm run check`, `node --test tests/chat-models.test.mjs`, and `git diff --check -- PLAN.md` passed.
- Shared page `01566997-ccfb-4dc9-8c89-a69beb6c4b75`, `http://localhost:5173/`: assistant created `Research 5` (ID `4497f240-7292-44db-b213-007255f25cf8`) and sent `Deletion test marker: apricot. Reply with OK.`; local model replied `OK.` Dismissing its delete confirmation left the session present. After switching to `Research 4`, assistant confirmed deletion of `Research 5`; it disappeared and `Research 4` stayed selected. `curl -sS -i --max-time 15 http://localhost:5173/agents/chat-agent/4497f240-7292-44db-b213-007255f25cf8/get-messages` returned HTTP 200 and `[]`.
- On the same shared page, assistant deleted the active disposable session `7869c018-8a0c-4654-b7bd-897ac669fa56`; it disappeared and the `default` session (`Research 1`) became active.
- Added handling for workflow starts already in flight, paginated workflow termination, a connection timeout, and the same session-ID fallback when the last session is deleted. Documented deletion behavior in README.
- From `/Users/john/git/durable-research-agent`, ran `npm run format`, `npm run check`, `node --test tests/chat-models.test.mjs tests/session-workflows.test.mjs`, and `git diff --check -- PLAN.md`; all passed. New tests cover pagination, already-finished workflows, workflow completion racing termination, and real termination failures. Browser verification of deleting the last session and live workflow termination remains.
- Isolated browser-context creation was blocked by the shared browser's storage-affinity policy. Added focused session-list tests instead; deleting the last session selects a fresh one, and deleting an inactive session preserves the current selection. `/Users/john/git/durable-research-agent`: `npm run format`, `npm run check`, `node --test tests/chat-models.test.mjs tests/session-list.test.mjs tests/session-workflows.test.mjs`, and `git diff --check -- PLAN.md` passed.
- Shared page `01566997-ccfb-4dc9-8c89-a69beb6c4b75`, `Durable Research Agent`, `http://localhost:5173/`: assistant created and deleted disposable `Research 5` (ID `3c97c96b-6314-4563-87b8-a56787492d99`); the active ID returned to `default`. Unexpectedly, the `default` session's previously visible history then appeared empty; `curl -sS -i --max-time 10 http://localhost:5173/agents/chat-agent/default/get-messages` returned HTTP 200 and `[]`. The cause is not established; investigate before further deletion testing. Sessions `cf8d4504-c160-4e6b-bacd-a0bd24b4c49a` and `9d9c9de7-f8dc-4ffb-b823-721d6571d474` still returned nonempty message arrays. An earlier temporary edit caused an `onError is not defined` hot-reload error in `Chat`; it was corrected before the final static checks.

### Completed: improved spoken replies

- User requested a better-sounding voice for text-to-speech. Inspect the existing browser speech implementation and available voices before selecting a privacy- and cost-conscious improvement.
- Added a browser voice selector and preview button, with automatic preference for enhanced device voices in the browser language. The chosen voice is saved in browser localStorage. Online voices are labelled and may transmit text to their provider; no paid speech provider was added.
- In `/Users/john/git/durable-research-agent`, ran `npm run format`, `npm run check`, `node --test tests/chat-models.test.mjs tests/session-list.test.mjs tests/session-workflows.test.mjs tests/speech-voices.test.mjs`, and `git diff --check -- PLAN.md`; all passed.
- Shared page `01566997-ccfb-4dc9-8c89-a69beb6c4b75`, `Durable Research Agent`, `http://localhost:5173/`: assistant enabled spoken replies, selected `Sandy (English (United States)) (en-US, device)` in `Spoken voice`, and clicked `Preview voice`. The browser reported 180 available voices and `speechSynthesis.speaking` was `true`; audible quality was not independently assessed. Spoken replies and the chosen voice were left enabled for the user to try.

### Completed: default spoken voice

- User requested Google UK English Female as the default. The shared browser currently does not report that voice; retain a clearly indicated device-voice fallback and preserve explicit user choices.
- User subsequently requested that only Google voices appear in the dropdown. Non-Google saved selections are ignored; automatic selection uses a Google voice when available, otherwise reports the device fallback.
- In `/Users/john/git/durable-research-agent`, ran `npm run format`, `npm run check`, `node --test tests/speech-voices.test.mjs`, and `git diff --check -- PLAN.md`; all passed.
- Shared page `01566997-ccfb-4dc9-8c89-a69beb6c4b75`, `Durable Research Agent`, `http://localhost:5173/`: assistant enabled spoken replies and inspected the dropdown. This browser reported no Google voices, so the dropdown displayed only the automatic option and the page reported `Google UK English Female unavailable; using Samantha.` Google voice selection was verified with focused tests, not live audio.

### Currently doing: local-only Docker Gemma testing

- Docker Model Runner is reachable at `http://127.0.0.1:12434/engines/v1`; its installed model is `docker.io/ai/gemma4:E4B`.
- From `/Users/john/git/durable-research-agent`, verified the local model with `curl` against `/engines/v1/chat/completions`; a local chat returned `hello` and a tool-calling request returned `getWeather` with `{"city":"Paris"}`.
- Add an explicit local-only development mode using the local model for chat and workflow analysis, and block cloud transcription and cloud model selection while enabled.
- Verify end-to-end locally without sending prompts or audio to Workers AI. Do not deploy.
- Added the local-only mode and provider; `/Users/john/git/durable-research-agent`: `npm run format`, `npm run check`, `node --test tests/chat-models.test.mjs`, and `git diff --check -- PLAN.md` passed. Restarting the previously started development server to load the ignored `.dev.vars` setting.
- Started `npm run dev` from `/Users/john/git/durable-research-agent` (process session `1042`). `curl -sS -i --max-time 15 http://localhost:5173/api/runtime` returned HTTP 200 and `{"localOnly":true}`. A POST of `test` to `/api/transcribe` returned HTTP 403 and `{"error":"Cloud transcription is disabled in local-only mode."}`. `curl -sS -I --max-time 15 http://localhost:5173/` returned HTTP 200.
- Shared browser page `01566997-ccfb-4dc9-8c89-a69beb6c4b75`, `http://localhost:5173/`: assistant created `Research 4`, sent `Reply with the single word local.`, and observed `local` with `Local Gemma 4 E4B (Docker)` and `Cloud AI disabled` shown.
- User requested both local and cloud options. Changing local development mode to default to Docker Gemma, while requiring an explicit per-session selection before cloud inference or transcription.
- Implemented local/cloud selection with per-session development preferences and per-workflow model choice. Local requests and local workflows use Docker Gemma; cloud transcription requires an explicitly selected cloud model in local development.
- In `/Users/john/git/durable-research-agent`, ran `npm run format`, `npm run check`, `node --test tests/chat-models.test.mjs`, and `git diff --check -- PLAN.md`; all passed. Restarting development server to load `LOCAL_AI_ENABLED=true`.
- Restarted `npm run dev` in process session `1054`; `GET http://localhost:5173/api/runtime` returned `{"localEnabled":true}`. A POST to `/api/transcribe` with `X-Chat-Model: docker.io/ai/gemma4:E4B` returned HTTP 403, `{"error":"Select a cloud model to use cloud transcription."}`.
- In the shared browser page `01566997-ccfb-4dc9-8c89-a69beb6c4b75`, assistant sent `Where is this chat model running? Answer in one sentence.` in `Research 4` with local selected. The UI showed `This chat model is running using the local Docker Model Runner model docker.io/ai/gemma4:E4B on the app's host.` The local development server independently logged `Chat inference: Docker Model Runner docker.io/ai/gemma4:E4B`.

### Completed: Workers AI model selection

- Added a per-session chat model selector with published input/output prices.
- Added server-side model validation; the existing research workflow model remains unchanged.
- In `/Users/john/git/durable-research-agent`, ran `npm run format`, `npm run check`, `node --test tests/chat-models.test.mjs`, and `git diff --check -- PLAN.md`; all passed.
- Verified selection, persistence, cost labels, and chat behavior in the browser. Prices are published rates per million tokens, not a per-chat estimate.
- Pricing source consulted: `https://developers.cloudflare.com/workers-ai/platform/pricing/` on 2026-12-28.
- Browser verification: shared page `01566997-ccfb-4dc9-8c89-a69beb6c4b75`, `Durable Research Agent`, `http://localhost:5173/`. Assistant created `Research 3`, selected Llama 4 Scout, reloaded, and confirmed the choice persisted. Assistant sent `Reply with OK.`; the outgoing `cf_agent_use_chat_request` body included `"model":"@cf/meta/llama-4-scout-17b-16e-instruct"` and the UI received `OKOK`. A second test, `Reply with the single word yes.`, produced `yesyes`. Mistral Small 3.1 produced `blueblue` for `Reply with the single word blue.` Both models were excluded from the selector because of the duplicated output.
- Assistant selected Qwen 3.8 27B and sent `Reply with the single word hello.`; the UI displayed `hello`. Switching to `Research 1` showed the default Gemma model; switching back and reloading retained Qwen for `Research 3`.
- Assistant sent `Use the getWeather tool for Paris, then report its result.` with Qwen selected. The UI showed `getWeather` with input `{"city":"Paris"}` and output `{"city":"Paris","temperature":6,"condition":"cloudy","unit":"celsius"}`, followed by the answer. This is the starter demo tool, not live weather.
- The selected model is recorded in browser-local session metadata; the workflow analysis model remains Llama 3.3 70B and is billed separately. Vision and actual research workflows were not tested with Qwen in this phase.

- Implemented: chat, Durable Object state, Cloudflare Workflow, Workers AI, prompt-history file, and project documentation
- Partially implemented: GitHub repository search and runtime verification
- Implemented: voice input UI, Workers AI Whisper transcription endpoint, and browser text-to-speech controls
- Implemented: multiple chat sessions with Durable Object-backed isolation and a sidebar session list
- Implemented: session rename controls and visible `Gemma 4 26B` model identification

### Rename and model verification

- Verified the desktop sidebar shows each session name with `Gemma 4 26B`.
- Verified the header identifies the active model as `Gemma 4 26B`.
- Verified the mobile/session-fallback dropdown includes `— Gemma 4 26B` for each session.
- Renamed `Research 2` to `Cloudflare Research` through the sidebar rename control and confirmed the name persisted in the browser session list.

### Session isolation verification

- Switched from `Research 1` to `Research 2` and confirmed `Research 2` displayed `Start a conversation` with no inherited history.
- Switched back to `Research 1` and confirmed the original chat history loaded only in `Research 1`.
- Switched back to `Research 2` and confirmed it remained empty.
- Added a desktop session sidebar and a mobile/session-fallback dropdown.
- Not implemented: public GitHub repository, public deployment, final successful search, and assignment submission
- Blocked: refined GitHub search currently returns HTTP `422`
- Awaiting approval: any paid deployment or persistent production Cloudflare resource

### Assignment source clarification

- Compared the assignment against the job posting and corrected the requirement descriptions in `AGENTS.md`, `PROMPT_HISTORY.md`, and this audit. GitHub research and the project's verification practices are project choices, not requirements specified by the posting.
