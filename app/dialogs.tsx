import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { remainingCapacity, type Queue } from "../lib/queue";
import { Avatar, SkillName } from "./labels";

interface DialogProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  busy?: boolean;
}

export function Dialog({ title, onClose, children, busy }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = ref.current!;
    element.showModal();
    element.querySelector("input")?.focus();
    return () => element.close();
  }, []);

  return (
    <dialog ref={ref} aria-labelledby="dialog-title"
      onCancel={event => {
        event.preventDefault();
        if (!busy) onClose();
      }}
      onClick={event => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <div className="dialog-inner">
        <div className="dialog-heading">
          <h2 id="dialog-title">{title}</h2>
          <button className="icon-button" aria-label="Close dialog" onClick={onClose} disabled={busy}>
            <X size={19} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function AgentsDialog({ queue, onClose }: { queue: Queue; onClose: () => void }) {
  const remaining = remainingCapacity(queue);
  return (
    <Dialog title="Agent capacity" onClose={onClose}>
      <p className="description">Assigned requests use points from each agent’s capacity.</p>
      <ul className="agent-list">
        {queue.agents.map(agent => {
          const free = remaining.get(agent.id)!;
          return (
            <li key={agent.id}>
              <div className="agent-info">
                <Avatar agent={agent} />
                <strong>{agent.name}</strong>
                <span className="agent-id">{agent.id}</span>
                <span className="agent-free">{free} of {agent.capacityPoints} pts free</span>
              </div>
              <div className="agent-skills">
                {agent.skills.map(skill => <SkillName key={skill} skill={skill} />)}
              </div>
            </li>
          );
        })}
      </ul>
    </Dialog>
  );
}

export function RulesDialog({ onClose }: { onClose: () => void }) {
  return (
    <Dialog title="How assignment works" onClose={onClose}>
      <ol className="rules-list">
        <li>
          <strong>Start with unassigned requests</strong>
          <p>Every run includes the whole queue, even when filters are on. Existing assignments stay in place and use capacity.</p>
        </li>
        <li>
          <strong>Process high priority first</strong>
          <p>Within each priority, the oldest request comes first. If creation times match, the lowest request ID goes first.</p>
        </li>
        <li>
          <strong>Match the skill and effort</strong>
          <p>Choose a skilled agent who can fit the work and will have the most points left. The lowest agent ID wins a tie.</p>
        </li>
        <li>
          <strong>Explain unassigned work</strong>
          <p>“No matching skill” means nobody has the skill. “No capacity” means no agent with the skill has enough points left.</p>
        </li>
      </ol>
    </Dialog>
  );
}
