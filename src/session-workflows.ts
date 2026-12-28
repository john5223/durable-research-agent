type TrackedWorkflow = {
  workflowId: string;
  status: string;
};

type WorkflowManager = {
  getWorkflows: (criteria: { limit: number; cursor?: string }) => {
    workflows: TrackedWorkflow[];
    nextCursor: string | null;
  };
  getWorkflowStatus: (
    binding: "RESEARCH_WORKFLOW",
    workflowId: string
  ) => Promise<{ status: string }>;
  terminateWorkflow: (workflowId: string) => Promise<void>;
};

const isFinished = (status: string) =>
  ["complete", "errored", "terminated"].includes(status);

export async function terminateSessionWorkflows(agent: WorkflowManager) {
  const workflows: TrackedWorkflow[] = [];
  let cursor: string | undefined;
  do {
    const page = agent.getWorkflows({ limit: 100, cursor });
    workflows.push(...page.workflows);
    cursor = page.nextCursor ?? undefined;
  } while (cursor);

  for (const workflow of workflows) {
    if (isFinished(workflow.status)) continue;
    const status = await agent.getWorkflowStatus(
      "RESEARCH_WORKFLOW",
      workflow.workflowId
    );
    if (isFinished(status.status)) continue;
    try {
      await agent.terminateWorkflow(workflow.workflowId);
    } catch (error) {
      const current = await agent.getWorkflowStatus(
        "RESEARCH_WORKFLOW",
        workflow.workflowId
      );
      if (!isFinished(current.status)) throw error;
    }
  }
}
