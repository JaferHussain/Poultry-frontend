/** The error text of a failed API response (JSON `error`/`message`, or the plain-text body), else `fallback`. */
export async function getErrorMessageFromResponse(response: Response, fallback: string) {
  if ((response.headers.get("content-type") || "").includes("application/json")) {
    const body = await response.json().catch(() => null);
    if (typeof body?.error === "string" && body.error.trim()) {
      return body.error.trim();
    }
    if (typeof body?.message === "string" && body.message.trim()) {
      return body.message.trim();
    }
  } else {
    const text = await response.text().catch(() => "");
    if (text.trim()) {
      return text.trim();
    }
  }
  return fallback;
}

export function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message.trim() ? error.message : fallback;
}
