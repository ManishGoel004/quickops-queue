import { useState } from "react";
import {
  ChevronDown, CircleAlert, CircleDashed, ListFilter, RefreshCw,
  Search, SearchX, UserRound, X,
} from "lucide-react";
import type { Agent, Queue, QueueRequest } from "../lib/queue";
import { Avatar, PriorityLabel, SkillName } from "./labels";

const dateFormat = new Intl.DateTimeFormat("en-US", {
  month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
  timeZone: "UTC", hourCycle: "h23",
});

function Assignment({ item, agent }: { item: QueueRequest; agent?: Agent }) {
  if (agent) {
    return <span className="assignee"><Avatar agent={agent} />{agent.name}</span>;
  }
  if (!item.unassignedReason) {
    return <span className="pending"><CircleDashed size={17} />Unassigned</span>;
  }
  const missingSkill = item.unassignedReason === "no_matching_skill";
  return (
    <span className="reason" title={missingSkill
      ? "No agent has this skill."
      : "No agent with this skill has enough points left."}>
      <CircleAlert size={16} />
      {missingSkill ? "No matching skill" : "No capacity"}
    </span>
  );
}

function matchesAssignment(row: QueueRequest, filter: string) {
  switch (filter) {
    case "all": return true;
    case "assigned": return row.assignedAgentId !== null;
    case "unassigned": return row.assignedAgentId === null;
    default: return row.assignedAgentId === filter || row.unassignedReason === filter;
  }
}

interface TableProps {
  queue: Queue;
  onRefresh: () => void;
  refreshing: boolean;
  busy: boolean;
}

export function RequestTable({ queue, onRefresh, refreshing, busy }: TableProps) {
  const [search, setSearch] = useState("");
  const [priority, setPriority] = useState("all");
  const [assignment, setAssignment] = useState("all");
  const query = search.trim().toLowerCase();
  const filtered = !!query || priority !== "all" || assignment !== "all";
  const agents = new Map(queue.agents.map(agent => [agent.id, agent]));
  const rows = queue.requests.filter(row =>
    (priority === "all" || row.priority === Number(priority)) &&
    matchesAssignment(row, assignment) &&
    `${row.id} ${row.title}`.toLowerCase().includes(query)
  );

  function clearFilters() {
    setSearch("");
    setPriority("all");
    setAssignment("all");
  }

  return (
    <section className="queue-panel" aria-label="Requests" aria-busy={busy}>
      <div className="toolbar">
        <div className="search">
          <Search size={17} />
          <input type="search" placeholder="Search requests…" aria-label="Search requests" value={search}
            onChange={event => setSearch(event.target.value)} />
          {search && (
            <button type="button" className="icon-button" aria-label="Clear search" onClick={() => setSearch("")}>
              <X size={15} />
            </button>
          )}
        </div>
        <label className={`filter ${priority !== "all" ? "active" : ""}`}>
          <ListFilter size={16} />
          <select aria-label="Filter by priority" value={priority} onChange={event => setPriority(event.target.value)}>
            <option value="all">All priorities</option>
            <option value="1">High</option>
            <option value="2">Medium</option>
            <option value="3">Low</option>
          </select>
          <ChevronDown size={15} />
        </label>
        <label className={`filter ${assignment !== "all" ? "active" : ""}`}>
          <UserRound size={16} />
          <select aria-label="Filter by assignment" value={assignment} onChange={event => setAssignment(event.target.value)}>
            <option value="all">All assignments</option>
            <option value="assigned">Assigned</option>
            <option value="unassigned">Unassigned</option>
            <optgroup label="Agents">
              {queue.agents.map(agent => <option key={agent.id} value={agent.id}>{agent.name}</option>)}
            </optgroup>
            <optgroup label="Reasons">
              <option value="no_matching_skill">No matching skill</option>
              <option value="no_capacity">No capacity</option>
            </optgroup>
          </select>
          <ChevronDown size={15} />
        </label>
        <button className="button refresh" aria-label="Refresh queue" title="Refresh queue" onClick={onRefresh} disabled={busy}>
          <RefreshCw size={16} className={refreshing ? "spin" : ""} />
        </button>
      </div>
      {filtered && (
        <div className="filter-note">
          <span>Showing {rows.length} of {queue.requests.length}. Assignment runs on the full queue.</span>
          <button className="text-button" onClick={clearFilters}>Clear filters</button>
        </div>
      )}
      {rows.length > 0 ? (
        <table>
          <thead>
            <tr>
              <th scope="col">ID</th>
              <th scope="col">Request</th>
              <th scope="col">Priority</th>
              <th scope="col">Skill</th>
              <th scope="col">Effort</th>
              <th scope="col">Created <span className="timezone">(UTC)</span></th>
              <th scope="col">Assignment</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(item => (
              <tr key={item.id}>
                <td className="request-id">{item.id}</td>
                <th scope="row" className="request-title">{item.title}</th>
                <td className="request-priority"><PriorityLabel priority={item.priority} /></td>
                <td className="request-skill"><SkillName skill={item.skill} /></td>
                <td className="request-effort">{item.effortPoints} {item.effortPoints === 1 ? "pt" : "pts"}</td>
                <td className="request-time">
                  <time dateTime={item.createdAt} title={item.createdAt}>{dateFormat.format(new Date(item.createdAt))}</time>
                </td>
                <td className="request-assignment">
                  <Assignment item={item} agent={agents.get(item.assignedAgentId ?? "")} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="empty">
          <SearchX size={30} />
          <h2>{filtered ? "No matching requests" : "No requests yet"}</h2>
          <p>{filtered ? "Try a different title, ID or filter." : "Add a request to get started."}</p>
        </div>
      )}
      {rows.length > 0 && (
        <div className="table-footer">
          <span aria-live="polite">{rows.length} {rows.length === 1 ? "request" : "requests"}</span>
          <span>Sorted by priority, then oldest first</span>
        </div>
      )}
    </section>
  );
}
