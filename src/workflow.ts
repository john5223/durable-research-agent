import { AgentWorkflow } from "agents/workflows";
import type { AgentWorkflowEvent, AgentWorkflowStep } from "agents/workflows";
import type { ChatAgent } from "./server";
import { generateText } from "ai";
import { isLocalAIEnabled, localGemma } from "./local-ai";
import { LOCAL_CHAT_MODEL, resolveChatModel } from "./chat-models";

type ResearchParams = {
  task: string;
  modelId?: string;
};

type SearchResult = {
  name: string;
  description: string | null;
  stars: number;
  forks: number;
  language: string | null;
  updatedAt: string;
};

type SearchResponse = {
  items: Array<{
    full_name: string;
    description: string | null;
    stargazers_count: number;
    forks_count: number;
    language: string | null;
    updated_at: string;
  }>;
};

type Progress = {
  step: string;
  status: "running" | "complete" | "error";
  percent: number;
  message: string;
};

export class ResearchWorkflow extends AgentWorkflow<
  ChatAgent,
  ResearchParams,
  Progress,
  Env
> {
  async run(
    event: AgentWorkflowEvent<ResearchParams>,
    step: AgentWorkflowStep
  ) {
    const task = event.payload.task;
    const modelId = event.payload.modelId;
    const localEnabled = isLocalAIEnabled(this.env);
    const useLocal =
      modelId === LOCAL_CHAT_MODEL.id ||
      (localEnabled && modelId === undefined);
    if (useLocal && !localEnabled) {
      throw new Error("Local Docker AI is not enabled.");
    }
    if (!useLocal && modelId !== undefined) resolveChatModel(modelId);

    await this.reportProgress({
      step: "search",
      status: "running",
      percent: 0.15,
      message: "Searching GitHub for relevant repositories..."
    });

    const repositories = await step.do(
      "search-github",
      {
        retries: {
          limit: 3,
          delay: "5 seconds",
          backoff: "exponential"
        }
      },
      async () => {
        const queries = [
          `${task.slice(0, 120)} language:typescript`,
          "typescript agent framework cloudflare workers",
          "cloudflare workers ai agents language:typescript"
        ];

        let data: SearchResponse | null = null;
        let lastStatus = 0;

        for (const query of queries) {
          const response = await fetch(
            `https://api.github.com/search/repositories?q=${encodeURIComponent(query)}&sort=stars&order=desc&per_page=5`,
            {
              headers: {
                Accept: "application/vnd.github+json",
                "User-Agent": "Durable-Research-Agent/1.0"
              }
            }
          );

          lastStatus = response.status;
          if (response.ok) {
            data = (await response.json()) as SearchResponse;
            break;
          }
        }

        if (!data) {
          throw new Error(`GitHub search failed with ${lastStatus}`);
        }

        return data.items.map((item) => ({
          name: item.full_name,
          description: item.description,
          stars: item.stargazers_count,
          forks: item.forks_count,
          language: item.language,
          updatedAt: item.updated_at
        })) as SearchResult[];
      }
    );

    await this.reportProgress({
      step: "details",
      status: "running",
      percent: 0.45,
      message: "Fetching repository details..."
    });

    const details = await step.do(
      "fetch-repository-details",
      {
        retries: {
          limit: 3,
          delay: "5 seconds",
          backoff: "exponential"
        }
      },
      async () => {
        const selected = repositories.slice(0, 3);
        const results = await Promise.all(
          selected.map(async (repository) => {
            const [owner, name] = repository.name.split("/");
            const response = await fetch(
              `https://api.github.com/repos/${owner}/${name}`,
              {
                headers: {
                  Accept: "application/vnd.github+json",
                  "User-Agent": "Durable-Research-Agent/1.0"
                }
              }
            );

            if (!response.ok) {
              return repository;
            }

            const data = (await response.json()) as {
              open_issues_count: number;
              license: { name: string } | null;
              html_url: string;
              default_branch: string;
              topics: string[];
            };

            return {
              ...repository,
              url: data.html_url,
              openIssues: data.open_issues_count,
              license: data.license?.name ?? "No license",
              defaultBranch: data.default_branch,
              topics: data.topics
            };
          })
        );

        return results;
      }
    );

    await this.reportProgress({
      step: "analysis",
      status: "running",
      percent: 0.75,
      message: useLocal
        ? "Analyzing repositories with local Docker Gemma..."
        : "Analyzing repositories with Workers AI..."
    });

    const analysis = await step.do(
      useLocal ? "local-gemma-analysis" : "workers-ai-analysis",
      {
        retries: {
          limit: 3,
          delay: "10 seconds",
          backoff: "exponential"
        }
      },
      async () => {
        if (useLocal) {
          const result = await generateText({
            model: localGemma(),
            system:
              "You are a senior software engineer comparing open-source repositories. Be concise, evidence-based, and distinguish strengths, tradeoffs, and risks.",
            prompt: `Research task: ${task}\n\nRepository data:\n${JSON.stringify(details, null, 2)}\n\nReturn: 1) a short recommendation, 2) a comparison table, 3) the strongest and weakest options, and 4) any risks or missing evidence.`,
            maxOutputTokens: 2048
          });
          if (!result.text.trim()) {
            throw new Error("Local Gemma returned no repository analysis.");
          }
          return result.text;
        }
        const response = (await this.env.AI.run(
          "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
          {
            messages: [
              {
                role: "system",
                content:
                  "You are a senior software engineer comparing open-source repositories. Be concise, evidence-based, and distinguish strengths, tradeoffs, and risks."
              },
              {
                role: "user",
                content: `Research task: ${task}\n\nRepository data:\n${JSON.stringify(details, null, 2)}\n\nReturn: 1) a short recommendation, 2) a comparison table, 3) the strongest and weakest options, and 4) any risks or missing evidence.`
              }
            ],
            max_tokens: 2048
          }
        )) as { response?: string };

        return response.response ?? "No analysis was generated.";
      }
    );

    await this.reportProgress({
      step: "complete",
      status: "complete",
      percent: 1,
      message: "Repository analysis complete."
    });

    const result = {
      status: "complete",
      task,
      repositories: details,
      analysis
    };

    await step.reportComplete(result);
    return result;
  }
}
