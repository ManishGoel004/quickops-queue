import { queueOrder, remainingCapacity, type Agent, type AssignmentResult, type Queue, type QueueRequest } from "./queue";

// Make a plan from a snapshot. The caller decides how to persist it.
export function assignRequests(queue: Queue): AssignmentResult {
  const remaining = remainingCapacity(queue);
  const unassignedIds: string[] = [];
  let assignedCount = 0;

  const requests = [...queue.requests].sort(queueOrder).map((request): QueueRequest => {
    if (request.assignedAgentId !== null) return request;

    let hasSkill = false;
    let best: Agent | undefined;
    let bestSpare = -1;

    for (const agent of queue.agents) {
      if (!agent.skills.includes(request.skill)) continue;
      hasSkill = true;
      const spare = remaining.get(agent.id)! - request.effortPoints;
      if (spare < 0) continue;

      if (!best || spare > bestSpare || (spare === bestSpare && agent.id < best.id)) {
        best = agent;
        bestSpare = spare;
      }
    }

    if (!best) {
      unassignedIds.push(request.id);
      return {
        ...request,
        unassignedReason: hasSkill ? "no_capacity" : "no_matching_skill",
      };
    }

    remaining.set(best.id, bestSpare);
    assignedCount++;
    return { ...request, assignedAgentId: best.id, unassignedReason: null };
  });

  return { assignedCount, unassignedIds, queue: { agents: queue.agents, requests } };
}
