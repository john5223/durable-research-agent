import { strict as assert } from "node:assert";
import { test } from "node:test";
import { terminateSessionWorkflows } from "../src/session-workflows.ts";

test("terminates active workflows across pages and skips finished ones", async () => {
  const terminated = [];
  const checked = [];
  const agent = {
    getWorkflows({ cursor }) {
      return cursor
        ? {
            workflows: [{ workflowId: "stale", status: "running" }],
            nextCursor: null
          }
        : {
            workflows: [
              { workflowId: "finished", status: "complete" },
              { workflowId: "active", status: "running" }
            ],
            nextCursor: "next"
          };
    },
    async getWorkflowStatus(_binding, id) {
      checked.push(id);
      return { status: id === "stale" ? "complete" : "running" };
    },
    async terminateWorkflow(id) {
      terminated.push(id);
    }
  };
  await terminateSessionWorkflows(agent);
  assert.deepEqual(checked, ["active", "stale"]);
  assert.deepEqual(terminated, ["active"]);
});

test("tolerates completion racing termination but propagates real errors", async () => {
  let status = "running";
  const agent = {
    getWorkflows: () => ({
      workflows: [{ workflowId: "active", status: "running" }],
      nextCursor: null
    }),
    getWorkflowStatus: async () => ({ status }),
    terminateWorkflow: async () => {
      throw new Error("termination failed");
    }
  };
  await assert.rejects(terminateSessionWorkflows(agent), /termination failed/);
  agent.terminateWorkflow = async () => {
    status = "complete";
    throw new Error("already completed");
  };
  await terminateSessionWorkflows(agent);
});
