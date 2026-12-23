import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { POST as assign } from "../app/api/assignments/route";
import { GET } from "../app/api/queue/route";
import { POST as create } from "../app/api/requests/route";
import type { AssignmentResult, Queue } from "../lib/queue";

function post(body?: string, contentType = "application/json") {
  return new Request("http://localhost/api", {
    method: "POST", headers: { "Content-Type": contentType }, body,
  });
}

async function snapshot(): Promise<Queue> {
  const response = GET();
  assert.equal(response.status, 200);
  return response.json();
}

test("HTTP handlers with a real SQLite file", async t => {
  const folder = mkdtempSync(join(tmpdir(), "quickops-test-"));
  const previous = process.env.QUICKOPS_DB_PATH;
  process.env.QUICKOPS_DB_PATH = join(folder, "queue.sqlite");
  t.after(() => {
    if (previous === undefined) delete process.env.QUICKOPS_DB_PATH;
    else process.env.QUICKOPS_DB_PATH = previous;
    rmSync(folder, { recursive: true, force: true });
  });

  const initial = await snapshot();
  assert.equal(initial.agents.length, 3);
  assert.equal(initial.requests.length, 9);
  assert.ok(initial.requests.every(r => r.assignedAgentId === null && r.unassignedReason === null));

  await t.test("bad JSON, incorrect types and unsupported operations leave the seed untouched", async () => {
    assert.equal((await create(post("{"))).status, 400);
    assert.equal((await create(post("{}", "text/plain"))).status, 415);
    const invalid = await create(post('{"title":"ab"}'));
    assert.equal(invalid.status, 400);
    assert.ok((await invalid.json()).fields.title);
    assert.equal((await assign(post('{"agent":"A3"}'))).status, 400);
    assert.deepEqual(await snapshot(), initial);
  });

  const response = await assign(post());
  assert.equal(response.status, 200);
  const first: AssignmentResult = await response.json();
  await t.test("the exact seed outcome persists when the database is reopened", async () => {
    assert.equal(first.assignedCount, 6);
    assert.deepEqual(first.unassignedIds, ["R105", "R106", "R108"]);
    const saved = await snapshot();
    assert.deepEqual(saved, first.queue);
    assert.deepEqual(saved.requests.map(r => [r.id, r.assignedAgentId, r.unassignedReason]), [
      ["R101", "A2", null], ["R103", "A3", null], ["R105", null, "no_matching_skill"],
      ["R102", "A1", null], ["R106", null, "no_capacity"], ["R107", "A1", null],
      ["R108", null, "no_capacity"], ["R104", "A2", null], ["R109", "A2", null],
    ]);
  });

  await t.test("a second POST reports zero and does not change stored state", async () => {
    const second = await assign(post("{}"));
    assert.deepEqual(await second.json(), { ...first, assignedCount: 0 });
    assert.deepEqual(await snapshot(), first.queue);
  });

  await t.test("new requests get server IDs and timestamps, persist and use only remaining points", async () => {
    const input = { title: "Update form", priority: 1, skill: "ui", effortPoints: 1 };
    const created = await create(post(JSON.stringify(input)));
    assert.equal(created.status, 201);
    const { request, queue } = await created.json();
    assert.equal(request.id, "R110");
    assert.equal(new Date(request.createdAt).toISOString(), request.createdAt);
    assert.deepEqual(request, {
      ...input, id: "R110", createdAt: request.createdAt, assignedAgentId: null, unassignedReason: null,
    });
    assert.deepEqual(await snapshot(), queue);
    const next = await create(post(JSON.stringify({ ...input, priority: 2 })));
    assert.equal((await next.json()).request.id, "R111");

    const result: AssignmentResult = await (await assign(post())).json();
    assert.equal(result.assignedCount, 1);
    const saved = await snapshot();
    assert.equal(saved.requests.find(r => r.id === "R110")?.assignedAgentId, "A3");
    assert.equal(saved.requests.find(r => r.id === "R111")?.unassignedReason, "no_capacity");
    assert.deepEqual(saved.requests.filter(r => !["R110", "R111"].includes(r.id)), first.queue.requests);
  });
});
