function field(err: unknown, key: string): string {
  if (typeof err === "object" && err !== null && key in err) {
    const v = (err as Record<string, unknown>)[key];
    return typeof v === "string" ? v : "";
  }
  return "";
}

/** Maps a Supabase/Postgres error to one of our own messages. */
export function mapGroupError(err: unknown): string {
  const code = field(err, "code");
  const message = field(err, "message");
  if (message.includes("invite_invalid")) {
    return "This invite link is invalid or has expired. Ask for a new one.";
  }
  if (code === "23514" || (code === "23502" && message.includes("name"))) {
    return "Please enter a name between 1 and 100 characters.";
  }
  if (code === "28000" || message.includes("not_authenticated")) {
    return "Please sign in again.";
  }
  if (code === "not_found") {
    return "This group or item no longer exists, or you don't have permission.";
  }
  if (code === "42501") {
    return "You don't have permission to do that.";
  }
  return "Something went wrong. Please try again.";
}
