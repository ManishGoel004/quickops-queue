export function queueResponse(action: () => unknown, status = 200) {
  try {
    return Response.json(action(), { status, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Queue storage error", error);
    return Response.json(
      { error: "Could not access the queue. Please try again." },
      { status: 500 },
    );
  }
}

export function badRequest(error: string, status = 400) {
  return Response.json({ error }, { status });
}

export function isJson(request: Request) {
  return request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() === "application/json";
}
