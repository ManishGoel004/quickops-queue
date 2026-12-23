"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import {
  ChevronDown, CircleAlert, CircleCheck, CircleDashed, CircleHelp, Gauge,
  Inbox, LoaderCircle, Plus, X, Zap,
} from "lucide-react";
import { remainingCapacity, type AssignmentResult, type CreateResult, type Queue } from "../lib/queue";
import { api, errorMessage } from "./client";
import { AgentsDialog, RulesDialog } from "./dialogs";
import { Avatar } from "./labels";
import { RequestForm } from "./request-form";
import { RequestTable } from "./request-table";

type Notice = { kind: "success" | "error"; message: string };
type Modal = "rules" | "agents" | "new";

function runSummary({ assignedCount, unassignedIds, queue }: AssignmentResult) {
  const assigned = assignedCount === 0 ? "No new assignments" :
    `${assignedCount} request${assignedCount === 1 ? "" : "s"} assigned`;
  if (unassignedIds.length === 0) return `${assigned}. All requests have an agent.`;

  const noSkill = queue.requests.filter(r => r.unassignedReason === "no_matching_skill").length;
  const noCapacity = unassignedIds.length - noSkill;
  const reasons = [
    noSkill && `${noSkill} with no matching skill`,
    noCapacity && `${noCapacity} with no capacity`,
  ].filter(Boolean).join(" and ");
  return `${assigned}. ${unassignedIds.length} unassigned (${reasons}).`;
}

function Overview({ queue }: { queue: Queue }) {
  const total = queue.requests.length;
  const assigned = queue.requests.filter(r => r.assignedAgentId !== null).length;
  const capacity = queue.agents.reduce((sum, agent) => sum + agent.capacityPoints, 0);
  const free = [...remainingCapacity(queue).values()].reduce((sum, points) => sum + points, 0);
  return (
    <dl className="overview" aria-label="Queue overview">
      <div className="metric total">
        <dt><span className="metric-icon"><Inbox /></span>Total requests</dt>
        <dd>{total}</dd>
      </div>
      <div className="metric assigned">
        <dt><span className="metric-icon"><CircleCheck /></span>Assigned</dt>
        <dd>{assigned}</dd>
      </div>
      <div className="metric unassigned">
        <dt><span className="metric-icon"><CircleDashed /></span>Unassigned</dt>
        <dd>{total - assigned}</dd>
      </div>
      <div className="metric capacity">
        <dt><span className="metric-icon"><Gauge /></span>Capacity used</dt>
        <dd>{capacity - free}<span> / {capacity} pts</span></dd>
      </div>
    </dl>
  );
}

export default function Page() {
  const [queue, setQueue] = useState<Queue>();
  const [operation, setOperation] = useState<"load" | "assign" | null>("load");
  const [notice, setNotice] = useState<Notice>();
  const [modal, setModal] = useState<Modal>();
  const [filterVersion, setFilterVersion] = useState(0);
  const busy = operation !== null;

  async function load(signal?: AbortSignal) {
    setOperation("load");
    setNotice(undefined);
    try {
      const data = await api<Queue>("/api/queue", { signal });
      if (!signal?.aborted) setQueue(data);
    } catch (error) {
      if (!signal?.aborted) setNotice({ kind: "error", message: errorMessage(error) });
    } finally {
      if (!signal?.aborted) setOperation(null);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, []);

  async function runAssignment() {
    setOperation("assign");
    setNotice(undefined);
    try {
      const result = await api<AssignmentResult>("/api/assignments", { method: "POST" });
      setQueue(result.queue);
      setNotice({ kind: "success", message: runSummary(result) });
    } catch (error) {
      setNotice({ kind: "error", message: errorMessage(error) });
    } finally {
      setOperation(null);
    }
  }

  function handleCreated({ request, queue }: CreateResult) {
    setQueue(queue);
    setFilterVersion(version => version + 1);
    setNotice({ kind: "success", message: `${request.id} added to the queue. Run assignment to find an agent.` });
    setModal(undefined);
  }

  function closeModal() {
    setModal(undefined);
  }

  return (
    <>
      <header className="topbar">
        <div className="container bar-content">
          <div className="brand">
            <Image src="/icon.svg" alt="" unoptimized width={33} height={33} />
            QuickOps
          </div>
          <nav aria-label="Queue information">
            {queue && (
              <button className="nav-button agents-button" onClick={() => setModal("agents")}>
                <span className="avatar-stack">
                  {queue.agents.map(agent => <Avatar key={agent.id} agent={agent} />)}
                </span>
                <span>{queue.agents.length} agents</span>
                <ChevronDown size={15} />
              </button>
            )}
            <button className="nav-button help-button" aria-label="How it works"
              title="How it works" onClick={() => setModal("rules")}>
              <CircleHelp size={17} />
              <span>How it works</span>
            </button>
          </nav>
        </div>
      </header>

      <main className="container">
        <div className="page-heading">
          <h1>Request queue</h1>
          <div className="actions">
            <button className="button" onClick={() => setModal("new")} disabled={!queue || busy}>
              <Plus size={18} /> New request
            </button>
            <button className="button primary" onClick={runAssignment} disabled={!queue || busy}>
              {operation === "assign" ? <LoaderCircle size={17} className="spin" /> : <Zap size={17} />}
              {operation === "assign" ? "Assigning…" : "Run assignment"}
            </button>
          </div>
        </div>

        {queue && <Overview queue={queue} />}
        {notice && (
          <div className={`notice ${notice.kind}`} role={notice.kind === "error" ? "alert" : "status"}>
            {notice.kind === "error" ? <CircleAlert size={18} /> : <CircleCheck size={18} />}
            <span>{notice.message}</span>
            {queue ? (
              <button className="icon-button" onClick={() => setNotice(undefined)} aria-label="Dismiss message">
                <X size={16} />
              </button>
            ) : <button className="text-button" onClick={() => load()}>Try again</button>}
          </div>
        )}

        {queue ? (
          <RequestTable key={filterVersion} queue={queue} onRefresh={() => load()}
            refreshing={operation === "load"} busy={busy} />
        ) : busy && (
          <div className="loading" role="status">
            <LoaderCircle size={21} className="spin" /> Loading requests…
          </div>
        )}
      </main>
      {modal === "rules" && <RulesDialog onClose={closeModal} />}
      {modal === "agents" && queue && <AgentsDialog queue={queue} onClose={closeModal} />}
      {modal === "new" && <RequestForm onClose={closeModal} onCreated={handleCreated} />}
    </>
  );
}
