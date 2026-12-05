export async function api(path, method = "GET", body) {
  const response = await fetch(`/api${path}`, {
    method,
    credentials: "same-origin",
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined
  });

  const idleMs = Number(response.headers.get("X-Session-Idle-Ms"));

  if (Number.isFinite(idleMs) && idleMs > 0) {
    window.dispatchEvent(
      new CustomEvent("session-activity", { detail: idleMs })
    );
  }

  const data = await response.json();

  if (!response.ok) {
    const error = new Error(
      data.message || data.error || "Please check the highlighted fields."
    );

    error.status = response.status;
    error.fields = data.errors || {};

    throw error;
  }

  return data;
}