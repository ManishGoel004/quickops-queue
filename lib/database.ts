import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import seed from "../seed.json";
import { assignRequests } from "./assignment";
import { queueOrder, type CreateResult, type Queue, type QueueRequest, type RequestInput } from "./queue";

function initialize(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE agents (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      skills TEXT NOT NULL CHECK (json_valid(skills)),
      capacityPoints INTEGER NOT NULL CHECK (capacityPoints >= 0)
    ) STRICT;

    CREATE TABLE requests (
      id INTEGER PRIMARY KEY,
      title TEXT NOT NULL CHECK (length(title) BETWEEN 3 AND 120),
      priority INTEGER NOT NULL CHECK (priority BETWEEN 1 AND 3),
      skill TEXT NOT NULL CHECK (skill IN ('api', 'ui', 'data', 'security')),
      effortPoints INTEGER NOT NULL CHECK (effortPoints BETWEEN 1 AND 5),
      createdAt TEXT NOT NULL,
      assignedAgentId TEXT REFERENCES agents(id),
      unassignedReason TEXT CHECK (unassignedReason IN ('no_matching_skill', 'no_capacity')),
      CHECK (assignedAgentId IS NULL OR unassignedReason IS NULL)
    ) STRICT;
    PRAGMA user_version = 1;
  `);

  const addAgent = db.prepare("INSERT INTO agents (id, name, skills, capacityPoints) VALUES (?, ?, ?, ?)");
  for (const agent of seed.agents) {
    addAgent.run(agent.id, agent.name, JSON.stringify(agent.skills), agent.capacityPoints);
  }

  const addRequest = db.prepare(`
    INSERT INTO requests (id, title, priority, skill, effortPoints, createdAt)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  for (const r of seed.requests) {
    addRequest.run(Number(r.id.slice(1)), r.title, r.priority, r.skill, r.effortPoints, r.createdAt);
  }
}

// Hold the write lock from the initial snapshot through commit, including the first seed.
function transaction<T>(mode: "read" | "write", operation: (db: DatabaseSync) => T): T {
  const file = process.env.QUICKOPS_DB_PATH || join(process.cwd(), "data", "queue.sqlite");
  mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  try {
    db.exec("PRAGMA busy_timeout = 5000");
    const needsSeed = db.prepare("PRAGMA user_version").get()!.user_version === 0;
    db.exec(mode === "write" || needsSeed ? "BEGIN IMMEDIATE" : "BEGIN");
    try {
      // Another process may have seeded while we waited for the lock.
      if (needsSeed && db.prepare("PRAGMA user_version").get()!.user_version === 0) {
        initialize(db);
      }
      const result = operation(db);
      db.exec("COMMIT");
      return result;
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  } finally {
    db.close();
  }
}

function snapshot(db: DatabaseSync): Queue {
  const agents = db.prepare("SELECT * FROM agents ORDER BY id").all().map(row => ({
    id: String(row.id),
    name: String(row.name),
    skills: JSON.parse(String(row.skills)),
    capacityPoints: Number(row.capacityPoints),
  }));
  const requests = db.prepare(`
    SELECT 'R' || id AS id, title, priority, skill, effortPoints, createdAt,
           assignedAgentId, unassignedReason FROM requests
  `).all() as unknown as QueueRequest[];
  return { agents, requests: requests.sort(queueOrder) };
}

export function getQueue() {
  return transaction("read", snapshot);
}

export function createRequest(input: RequestInput): CreateResult {
  return transaction("write", db => {
    const inserted = db.prepare(`
      INSERT INTO requests (title, priority, skill, effortPoints, createdAt)
      VALUES (?, ?, ?, ?, ?)
    `).run(input.title, input.priority, input.skill, input.effortPoints, new Date().toISOString());

    const queue = snapshot(db);
    const request = queue.requests.find(row => row.id === `R${inserted.lastInsertRowid}`)!;
    return { request, queue };
  });
}

export function runAssignment() {
  return transaction("write", db => {
    const before = snapshot(db);
    const result = assignRequests(before);
    const previous = new Map(before.requests.map(row => [row.id, row]));
    const update = db.prepare(`
      UPDATE requests SET assignedAgentId = ?, unassignedReason = ?
      WHERE id = ? AND assignedAgentId IS NULL
    `);
    for (const row of result.queue.requests) {
      const old = previous.get(row.id)!;
      if (old.assignedAgentId !== row.assignedAgentId || old.unassignedReason !== row.unassignedReason) {
        update.run(row.assignedAgentId, row.unassignedReason, Number(row.id.slice(1)));
      }
    }
    return result;
  });
}
