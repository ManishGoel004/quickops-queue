import { effortOptions, priorities, skills, type RequestInput } from "./queue";

export type FieldErrors = Partial<Record<keyof RequestInput, string>>;

type ValidationResult =
  | { ok: true; value: RequestInput }
  | { ok: false; error: string; fields?: FieldErrors };

export function validateRequest(input: unknown): ValidationResult {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, error: "Expected a JSON object." };
  }

  const allowed = ["title", "priority", "skill", "effortPoints"];
  if (Object.keys(input).some(key => !allowed.includes(key))) {
    return { ok: false, error: "Only title, priority, skill and effortPoints are accepted." };
  }

  const body = input as Record<string, unknown>;
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const priority = priorities.find(value => value === body.priority);
  const skill = skills.find(value => value === body.skill);
  const effortPoints = effortOptions.find(value => value === body.effortPoints);
  const fields: FieldErrors = {};

  const length = Array.from(title).length;
  if (length < 3 || length > 120 || title.includes("\0")) {
    fields.title = "Enter a title between 3 and 120 characters.";
  }
  if (!priority) fields.priority = "Choose priority 1, 2 or 3.";
  if (!skill) fields.skill = "Choose API, UI, data or security.";
  if (!effortPoints) fields.effortPoints = "Choose a whole number from 1 to 5.";

  if (fields.title || !priority || !skill || !effortPoints) {
    return { ok: false, error: "Check the highlighted fields.", fields };
  }

  return { ok: true, value: { title, priority, skill, effortPoints } };
}
