import { Braces, Database, PanelsTopLeft, ShieldCheck } from "lucide-react";
import type { Agent, Priority, Skill } from "../lib/queue";

export const priorityLabel = { 1: "High", 2: "Medium", 3: "Low" };
export const skillLabel = { api: "API", ui: "UI", data: "Data", security: "Security" };
const skillIcons = { api: Braces, ui: PanelsTopLeft, data: Database, security: ShieldCheck };

export function SkillName({ skill }: { skill: Skill }) {
  const Icon = skillIcons[skill];
  return <span className={`skill ${skill}`}><Icon size={16} />{skillLabel[skill]}</span>;
}

export function PriorityLabel({ priority }: { priority: Priority }) {
  return (
    <span className={`priority p${priority}`} title={`Priority ${priority}`}>
      <svg width="13" height="13" viewBox="0 0 13 13" fill="currentColor" aria-hidden="true">
        <rect x="1" y="8" width="2.7" height="4" rx=".8" />
        <rect x="5.1" y="5" width="2.7" height="7" rx=".8" opacity={priority < 3 ? 1 : 0.3} />
        <rect x="9.2" y="1" width="2.7" height="11" rx=".8" opacity={priority === 1 ? 1 : 0.3} />
      </svg>
      {priorityLabel[priority]}
    </span>
  );
}

export function Avatar({ agent }: { agent: Agent }) {
  return (
    <span className="avatar" data-agent={agent.id} aria-hidden="true">
      {agent.name[0]}
    </span>
  );
}
