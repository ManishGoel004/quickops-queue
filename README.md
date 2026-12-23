# QuickOps request queue

A coordinator can add requests, filter the queue and assign work to agents by priority, skill and available capacity. The app uses Next.js, TypeScript and a local SQLite file.

## Run locally

Use Node.js 24 or 26 with npm. Node.js 22.13+ on the 22.x line also includes the required `node:sqlite` module. No database server, credentials or environment file is needed.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). The first queue read creates `data/queue.sqlite` from [seed.json](seed.json). Subsequent starts reuse that file. To try a fresh queue without disturbing saved work, set `QUICKOPS_DB_PATH` to a new writable file path before starting the server.

| Command | Purpose |
| --- | --- |
| `npm test` | Run the assignment, validation and HTTP handler tests. Each database test uses a temporary SQLite file. |
| `npm run typecheck` | Check TypeScript without emitting files. |
| `npm run build` | Build the production app. |
| `npm start` | Serve the production build. |

## Try the supplied queue

1. Start with nine unassigned requests. Open **3 agents** to see skills and available points.
2. Select **Run assignment**. Six requests receive an agent and use 11 of 12 points. R105 has no matching skill. R106 and R108 need more points than the matching agents have left.
3. Select **Unassigned** under **All assignments**. You should see R105, R106 and R108. Set the priority to **High** to narrow the list to R105, then select **Clear filters**.
4. Run assignment again. The summary reports no new assignments, and the same three requests remain unassigned.
5. Select **New request**, enter a title and choose **UI** and **1** effort point. Create the request and run assignment again. Mira takes it using the last available point. Restart the server and refresh the page to verify that the assignment persists.

## Screenshots

The [`docs/`](docs/) folder contains desktop and mobile screenshots of the queue after the first assignment run.

![Queue after the first assignment run](docs/queue.png)

[View the phone layout](docs/queue-mobile.png)

## HTTP API

All routes return JSON. A queue snapshot contains `agents` and `requests`. Each request has the seed fields plus `assignedAgentId` and `unassignedReason`. Both are `null` until the first assignment attempt. After a run, each request has either an agent ID or a reason.

| Method and path | Input | Success response |
| --- | --- | --- |
| `GET /api/queue` | None | `200` with the queue snapshot in processing order |
| `POST /api/requests` | JSON object with the four fields below | `201` with `request` and the updated `queue` |
| `POST /api/assignments` | Empty body or `{}` | `200` with `assignedCount` for this run, all `unassignedIds` in order, and the updated `queue` |

For example, send this body to `POST /api/requests` with `Content-Type: application/json`.

```json
{
  "title": "Fix mobile spacing",
  "priority": 2,
  "skill": "ui",
  "effortPoints": 1
}
```

Titles must contain 3–120 characters after trimming. Priority is 1 (high), 2 (medium) or 3 (low). Skills are `api`, `ui`, `data` or `security`. Effort is an integer from 1 through 5. The server generates the ID and UTC timestamp. Unknown fields are rejected.

Malformed JSON and invalid values return HTTP 400 with an `error` message and field-specific `fields` when applicable. Request creation requires JSON and returns 415 for other media types. Storage failures return 500.

## Design Notes

- **Storage.** SQLite stores agents with a short JSON skill list and requests with a nullable agent foreign key and a nullable reason. Both fields start empty. SQLite generates numeric keys, exposed as R101, R102 and so on. A schema version marks the one-time seed. Each write runs inside `BEGIN IMMEDIATE`, so a competing run reads the committed assignments before allocating points.
- **Assignment.** [The assignment engine](lib/assignment.ts) deducts existing assignments from each agent’s capacity first. It processes unassigned requests by priority (1 first), then oldest first, then lowest request ID. Among skilled agents with enough capacity, it chooses the one with the most points left after assignment. The lowest agent ID breaks a tie. The engine deducts the effort immediately, and the API saves only changed rows. For R requests and A agents, the engine takes O(R log R + R × A) time.
- **Unassigned requests.** If nobody has the skill, the reason is `no_matching_skill`. If the skill exists but no matching agent has enough points left, the reason is `no_capacity`.
- **Assumptions.** IDs compare lexicographically, timestamps compare as UTC instants, and existing assignments are permanent. Search and filters only affect the display. A run considers the full queue. A new request waits for the next run.
- **Tradeoff.** Returning the full queue after a write keeps the UI consistent in one round trip. For a larger queue I would add server-side filtering and pagination while keeping assignment global.

## Delivery

I spent approximately 4.5 hours on this project.

All 13 automated tests passed, and the production build succeeded. The form and filters worked in Chrome at desktop and mobile widths. Repeating the assignment run left the queue unchanged. New requests and assignments persisted after a server restart.

All required features are complete. No items remain outstanding.
