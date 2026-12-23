import assert from "node:assert/strict";
import { test } from "node:test";
import { assignRequests } from "../lib/assignment";
import { remainingCapacity, type Agent, type QueueRequest } from "../lib/queue";

function agent(id: string, capacityPoints: number, skills: Agent["skills"] = ["api"]): Agent {
  return { id, name: id, skills, capacityPoints };
}

function ticket(id: string, changes: Partial<QueueRequest> = {}): QueueRequest {
  return {
    id, title: "Test request", priority: 2, skill: "api", effortPoints: 1,
    createdAt: "2026-11-10T09:00:00Z", assignedAgentId: null, unassignedReason: null,
    ...changes,
  };
}

test("skill mismatch is different from insufficient capacity, even with other idle agents", () => {
  const result = assignRequests({
    agents: [agent("A1", 5, ["ui"]), agent("A2", 2)],
    requests: [ticket("R1", { skill: "security" }), ticket("R2", { effortPoints: 3 })],
  });
  assert.equal(result.assignedCount, 0);
  assert.deepEqual(result.unassignedIds, ["R1", "R2"]);
  assert.deepEqual(result.queue.requests.map(r => r.unassignedReason), ["no_matching_skill", "no_capacity"]);
});

test("priority, creation instant, then ID decide which requests take scarce capacity", () => {
  const input = {
    agents: [agent("A1", 2)],
    requests: [
      ticket("R2"), ticket("R3", { priority: 1, createdAt: "2026-11-11T09:00:00Z" }),
      ticket("R1", { createdAt: "2026-11-10T09:00:00.000Z" }),
      ticket("R0", { createdAt: "2026-11-10T09:01:00Z" }),
    ],
  };
  const original = structuredClone(input);
  const result = assignRequests(input);
  assert.deepEqual(result.queue.requests.map(r => [r.id, r.assignedAgentId]), [
    ["R3", "A1"], ["R1", "A1"], ["R2", null], ["R0", null],
  ]);
  assert.deepEqual(result.unassignedIds, ["R2", "R0"]);
  assert.deepEqual(input, original);
});

test("choose the most spare points, then the lowest ID, regardless of input order", () => {
  const agents = [agent("A2", 4), agent("A1", 3), agent("A3", 5, ["data"])];
  const requests = [ticket("R1"), ticket("R2", { effortPoints: 3 })];
  for (const order of [agents, [...agents].reverse()]) {
    const result = assignRequests({ agents: order, requests });
    assert.deepEqual(result.queue.requests.map(r => r.assignedAgentId), ["A2", "A1"]);
    assert.equal(remainingCapacity(result.queue).get("A1"), 0);
  }
});

test("existing work consumes capacity first, even when it has a lower priority", () => {
  const locked = ticket("R3", { priority: 3, assignedAgentId: "A1", effortPoints: 4 });
  const result = assignRequests({
    agents: [agent("A1", 5, ["api", "ui"]), agent("A2", 2)],
    requests: [
      ticket("R1", { priority: 1, skill: "ui", effortPoints: 2 }),
      ticket("R2", { unassignedReason: "no_capacity" }), locked,
    ],
  });
  assert.equal(result.assignedCount, 1);
  assert.deepEqual(result.unassignedIds, ["R1"]);
  assert.equal(result.queue.requests[0].unassignedReason, "no_capacity");
  assert.equal(result.queue.requests[1].assignedAgentId, "A2");
  assert.equal(result.queue.requests[1].unassignedReason, null);
  assert.deepEqual(result.queue.requests[2], locked);
});

test("a rerun leaves assignments and reasons unchanged and reports zero new assignments", () => {
  const first = assignRequests({
    agents: [agent("A1", 1)],
    requests: [ticket("R1"), ticket("R2"), ticket("R3", { skill: "ui" })],
  });
  const second = assignRequests(first.queue);
  assert.equal(second.assignedCount, 0);
  assert.deepEqual(second.unassignedIds, ["R2", "R3"]);
  assert.deepEqual(second.queue, first.queue);
});
