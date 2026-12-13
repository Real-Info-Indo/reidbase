import type { Msg } from "./conversations";

/** Capture once at submission or the first reply chunk, not on log refresh. */
export function createChatMessage(role: Msg["role"], content: string, mode?: string): Msg {
  return { role, content, ...(mode ? { mode } : {}), timestamp: new Date().toISOString() };
}

const witaFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Makassar",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Never substitute conversation activity dates for unknown message times. */
export function formatChatTimestamp(timestamp?: string | null): string {
  if (!timestamp) return "Time not recorded";
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "Time not recorded";
  return `${witaFormatter.format(date).replace(",", "")} WITA`;
}

export function chatMessageHeading(message: Msg): string {
  return `${message.role === "user" ? "User" : "REID"} (${formatChatTimestamp(message.timestamp)})`;
}