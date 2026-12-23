import type { FieldErrors } from "../lib/validation";

export class ApiError extends Error {
  constructor(message: string, readonly fields?: FieldErrors) {
    super(message);
  }
}

export async function api<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(path, { cache: "no-store", ...options });
  const body = await response.json().catch(() => null);
  if (!response.ok || !body) {
    throw new ApiError(body?.error ?? "The queue is unavailable. Please try again.", body?.fields);
  }
  return body;
}

export function errorMessage(error: unknown) {
  return error instanceof ApiError ? error.message : "Could not reach the queue. Check your connection and try again.";
}
