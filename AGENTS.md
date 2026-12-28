# Durable Research Agent project guidance

## Assignment requirements

- The [job posting](https://job-boards.greenhouse.io/cloudflare/jobs/8250155?gh_jid=8250155&gh_src=5ylsd31) asks for an AI-powered application on Cloudflare with an LLM, workflow or coordination, chat or voice input, and memory or state.
- The application form asks for the project's GitHub repository URL. AI-assisted coding is encouraged, but prompt history must be submitted.
- The posting recommends specific Cloudflare products; it does not require them or GitHub repository research.

## Project and submission guidance

- For this project, use a chat interface, Durable Object state, and a durable research workflow with checkpointed steps, retries, progress updates, and preserved results.
- Use Workers AI or another LLM; document the model and binding.
- Run and verify the app before presenting the assignment as complete.
- Plan to push the finished source to a public GitHub repository under John Curran's personal account.
- Include a concise project README with setup, architecture, demo instructions, and deployed URL when available.
- Preserve prompt history showing AI-assisted implementation.
- Submit the GitHub repository URL in the job application.
- Do not claim completion of the optional assignment in an application until runtime verification and submission are both complete.

## Fast implementation workflow

- Start by identifying the exact assignment deliverables and the smallest working vertical slice that proves each one.
- Verify the scaffold command, package versions, APIs, and pricing before adding code. Do not assume that an earlier or tutorial command is current.
- Prefer maintained starter repositories or official templates when the package CLI is retired or unavailable.
- Read the existing source before replacing starter demos; remove unrelated demo tools only after the core workflow is verified.
- Define source-of-truth types and bindings before implementing the runtime code.
- Verify Cloudflare authentication before editing resource configuration; confirm the account, account ID, and OAuth scopes without exposing credentials.
- Record every resource in source and distinguish configured bindings from deployed resources.
- Build the UI and Workflow in parallel only when interfaces are stable; otherwise implement the server workflow first and then wire chat progress.
- Add a status/result tool for every long-running Workflow.
- Add bounded fallback requests and explicit no-results/error states for external APIs.
- Validate GitHub search queries against the API before building analysis around unrelated results.
- Keep external API calls inside retried, checkpointed Workflow steps.
- Run `npm run format`, `npm run check`, and `npm run dev` after coherent implementation batches.
- Run a browser test after static validation, not only unit or type checks.
- If the browser is shared, record the page title, URL, page ID, exact messages, tool inputs, tool outputs, instance IDs, and final status.
- Update `PLAN.md` immediately after a blocker or successful phase; do not postpone operational details until the end.
- Preserve prompt history in a dedicated file under the project root.
- Commit coherent changes only after formatting and validation pass.
- Do not create a public remote repository or deploy until the user approves the repository owner, visibility, and Cloudflare cost.

## Runtime verification

- Before creating or enabling billable Cloudflare resources, preview each resource and state the likely usage-based costs or free-tier limits, if published by Cloudflare.
- Warn before deployment or enabling services that may incur charges, including Workers AI usage, Workers paid-plan usage, Durable Objects, Workflows, storage, logs, egress, or third-party APIs.
- Use free/local or temporary-preview options when available for verification.
- Ask for explicit approval before deploying to a production account or creating resources that are not clearly free or free-tier eligible.
- Do not present a resource as free or low-cost unless its current pricing or free-tier terms have been verified.
- Record the resources expected to be used and the cost-relevant limits in the README or verification notes.

- Use Cloudflare authentication before starting or deploying the app.
- Run `npm run types`, `npm run check`, and `npm run dev`.
- Confirm the browser loads the chat UI and establishes a WebSocket connection.
- Send a small repository-research request and confirm:
  - the chat starts `startResearch`;
  - the Workflow instance is created;
  - GitHub search and detail steps complete;
  - Workers AI analysis completes;
  - progress and final state reach the Agent and UI;
  - retries or failures are surfaced clearly;
- Record the exact verification commands and results.
- Do not add API secrets or Cloudflare credentials to source control.

## PLAN.md update discipline

- Keep `PLAN.md` continuously updated while work is in progress. Update it after each substantive phase change, runtime test, browser interaction, code change, authentication step, or discovered blocker.
- Record both the exact command and its purpose. Include working-directory context and relevant output or status.
- Record browser interactions verbatim where they may matter for reproducibility:
  - the browser page title and URL;
  - whether the browser page was visible or shared;
  - each exact message typed or sent;
  - the field or control used;
  - the timestamp or sequence order when known;
  - every relevant tool call and its input/output;
  - every workflow, session, instance, or process ID returned;
  - the expected result and the observed result;
  - whether each verification step passed or failed.
- When using a shared browser or typing into the application, explicitly distinguish browser actions performed by the assistant from actions performed by the user.
- Do not summarize away names, URLs, IDs, exact prompts, or error text if they are needed to reproduce or verify the work.
- Move completed items into `Completed`, keep active work in `Currently doing`, and keep future work in `Still to do`.
- Update the plan before launching a phase, as work proceeds, and immediately after a result or blocker is observed. Do not wait until the task is complete to document work.
- After editing `PLAN.md`, run `git diff --check -- PLAN.md` and report any formatting issue.

## Browser and runtime result details

- Confirm the local URL and whether it responded over `localhost`, `127.0.0.1`, or a deployed hostname.
- Record HTTP status and whether the page title, chat UI, WebSocket connection, and connection state were visible.
- For every submitted chat message, preserve the exact text, submission method, and UI state while it was running.
- Preserve tool-call details, including tool name, input JSON, output JSON, and whether the call returned `started`, `complete`, `running`, `errored`, or `denied`.
- For Workflow tests, preserve:
  - task text;
  - Workflow name and binding;
  - instance ID;
  - start time or sequence number;
  - progress steps and percentages;
  - GitHub search and detail results;
  - Workers AI model;
  - final result or error;
  - whether completion callbacks reached the Agent and browser.
