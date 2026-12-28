# AI-Assisted Implementation Prompt History

This file records key implementation and verification prompts used to build the Durable Research Agent.

## Project goal

Build a durable AI application for the Cloudflare Software Engineer, Cloudflare for SaaS optional assignment.

## Assignment requirements

The [job posting](https://job-boards.greenhouse.io/cloudflare/jobs/8250155?gh_jid=8250155&gh_src=5ylsd31) asks for an AI-powered application on Cloudflare with:

- An LLM
- Workflow or coordination
- User input via chat or voice
- Memory or state

The application form asks for the project's GitHub repository URL. AI-assisted
coding is encouraged, but prompt history must be submitted. The posting
recommends specific Cloudflare products; it does not require GitHub repository
research as the application's purpose.

## Implementation prompts

1. Start with the more sophisticated Cloudflare durable-agent workflow in a new repository.
2. Scaffold from the maintained Cloudflare Agents Starter.
3. Build a GitHub repository-research workflow using Agents SDK, Durable Objects, and Cloudflare Workflows.
4. Add an explicit workflow-status chat tool.
5. Add plan and AGENTS.md guidance for verbose command and browser-result recording.
6. Run Cloudflare authentication and runtime verification.
7. Mention resource costs before building billable resources.
8. Fix duplicate React keys found during chat-stream testing.
9. Narrow GitHub repository searches to TypeScript and add bounded fallback queries.

## Complete project-construction prompt record

The following exact or closely reconstructed user prompts guided creation of this repository:

```text
"lets build the more sophisiticated workflow in a new repo"
```

```text
"What was the assignment for the job posting again?"
```

```text
"Did we do all these?"
```

```text
"Add all of these to AGENTS.md in the project. Then lets start with runtime verificaiton"
```

```text
"make sure to mention costs when buliding new resources. Add that to AGENTS.md file in new repo. and then wait for the auth"
```

```text
"Write a PLAN.md file of the steps we have done, currently doing, and need still to do. Update this file as we go with the commands we are running"
```

```text
"Are you typing to the durable agent?"
```

```text
"what messages were sent?"
```

```text
"why is this not in Plan.md under currently doing?"
```

```text
"Add to AGENTS.md to be this verbose so we dont miss those details in the PLAN"
```

```text
"Add the steps we took to complete this to research folder in john5223.github.io. Make sure we include details. Packages installed. Resrouces used. Outline of project and packages, for example explain what wrangler is and what it created. Was all this free so far ? Will anything cost money in the future ?"
```

```text
"Did we include voice for this implementation ? What else did we not implement"
```

```text
"Put all of this into PLAN.md as well. Move everything we have done to Done. And write any possible new tasks such as building voice too. dont implement yet."
```

```text
"Anything to add to AGENTS.md for faster implementations next time"
```

## Additional implementation prompts reflected in later project files

These prompts are recorded as project directions rather than as claims that the implementation was completed unless separately verified:

- Build a durable AI application for the Cloudflare Software Engineer, Cloudflare for SaaS assignment.
- Use chat or voice input, memory or state, workflow or coordination, an LLM, a GitHub repository URL, and prompt history.
- Explain Cloudflare resource and usage costs before deployment.
- Wait for Cloudflare browser authentication.
- Record every command, browser interaction, tool input/output, Workflow instance ID, and runtime result in `PLAN.md`.
- Add package, resource, architecture, and cost details to the portfolio research folder.
- Audit all assignment requirements and list implemented, partial, missing, and future tasks.
- Add future voice input and output tasks without implementing them.
- Add a faster implementation workflow to project `AGENTS.md`.

## Subsequent user prompts

The following prompts are recorded in conversation order:

1. "Read AGENTS.md and PLAN.md . Implement voice"
2. "open for me to see too"
3. "How is the history stored ?"
4. "Can we make it so we can store multiple sessions and have an option to click between different sessions on the page ? Also how will this be deployed in cloudflare once the repo is pushed ?"
5. "The history is moving to the latest session added. Fix that.  Also make this design look better. Maybe show sessions on the side as a list."
6. "allow renaming of sessions. also mention the AI we are connected to in the dropdown"
7. "Is this using local gemma deployment or cloud one ?"
8. "What other models are available ? add those to dropdown. show costs too"
9. "Can it hook up to my local gemma model thats in docker ?"
11. "whats best way to connect this to local model running in docker ?"
12. "connect this to local gemma deployed in docker so we dont have costs during testing"
13. "Allow for cloud AI too in the drop down and make sure it functions. I want both options"
15. "implementing deleting of sessions"
16. "Can we have a better sounding voice when speaking the text ?"
19. "Only show google voices in the dropdown"
20. "Allow moving sessions to the right or left side of the screen."
21. "add these prompts to prompt history"

Voice input and output, session management, local and cloud model selection,
voice selection, and a movable session sidebar were implemented. Some runtime
verification remains incomplete, including voice transcription and live
workflow termination. The default session's history unexpectedly appeared empty
during deletion testing; the cause remains unconfirmed. See `PLAN.md` for
verification details and remaining work. No deployment or repository push is
claimed.

## Prompt-history maintenance

- This file should be updated whenever a new implementation prompt or direction changes project scope.
- Preserve exact user wording where practical.
- Separate exact browser prompts from planning and implementation instructions.
- Record whether a requested implementation was completed, partially completed, blocked, or deliberately deferred.
- Do not present future tasks as already implemented.

## Runtime test prompts sent through the browser

```text
Compare open-source TypeScript agent frameworks for a small Cloudflare agent.
```

```text
Check the status of workflow wf_oeSrHPeud3i4LS2u6kTYv and summarize the result if it is complete.
```

## Verification commands

```bash
npx wrangler login
npx wrangler whoami
npm run types
npm run check
npm run dev
curl -sS -I --max-time 15 http://localhost:5173
```

## Runtime result

- The browser UI loaded and the chat reported `Connected`.
- `startResearch` created workflow `wf_oeSrHPeud3i4LS2u6kTYv`.
- `getResearchStatus` confirmed that workflow was `complete`.
- The initial broad search produced unrelated repository results.
- A refined workflow was started as `wf_q39is9LP0yjXmEQUbVvYO`.
- `getResearchStatus` returned `errored` with GitHub search `422`.
- Static formatting and TypeScript checks continued to pass.
