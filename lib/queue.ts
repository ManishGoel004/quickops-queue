export const skills = ["api", "ui", "data", "security"] as const;
export const priorities = [1, 2, 3] as const;
export const effortOptions = [1, 2, 3, 4, 5] as const;
export type Skill = (typeof skills)[number];
export type Priority = (typeof priorities)[number];
export type UnassignedReason = "no_matching_skill" | "no_capacity";

export interface Agent {
  id: string;
  name: string;
  skills: Skill[];
  capacityPoints: number;
}

export interface RequestInput {
  title: string;
  priority: Priority;
  skill: Skill;
  effortPoints: number;
}

export interface QueueRequest extends RequestInput {
  id: string;
  createdAt: string;
  assignedAgentId: string | null;
  unassignedReason: UnassignedReason | null;
}

export interface Queue {
  agents: Agent[];
  requests: QueueRequest[];
}

export interface AssignmentResult {
  assignedCount: number;
  unassignedIds: string[];
  queue: Queue;
}

export interface CreateResult {
  request: QueueRequest;
  queue: Queue;
}

export function queueOrder(a: QueueRequest, b: QueueRequest) {
  return a.priority - b.priority ||
    Date.parse(a.createdAt) - Date.parse(b.createdAt) ||
    (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

export function remainingCapacity({ agents, requests }: Queue) {
  const remaining = new Map(agents.map(agent => [agent.id, agent.capacityPoints]));
  for (const { assignedAgentId, effortPoints } of requests) {
    if (assignedAgentId !== null) {
      remaining.set(assignedAgentId, remaining.get(assignedAgentId)! - effortPoints);
    }
  }
  return remaining;
}
