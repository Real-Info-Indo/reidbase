import { afterEach, describe, expect, it, vi } from "vitest";
import { createChatMessage, formatChatTimestamp, chatMessageHeading } from "@/lib/chatTimestamps";
import { logConversation, flushConversationLog } from "@/lib/chatLogger";

const { invokeUserData } = vi.hoisted(() => ({ invokeUserData: vi.fn().mockResolvedValue({}) }));
vi.mock("@/lib/userDataApi", () => ({ invokeUserData }));
afterEach(() => { vi.useRealTimers(); vi.clearAllMocks(); });

describe("chat message timestamps", () => {
  it("records submission and reply times separately", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-13T23:41:05Z"));
    const user = createChatMessage("user", "Compare the figures");
    vi.setSystemTime(new Date("2026-12-13T23:42:20Z"));
    const reply = createChatMessage("assistant", "Here are the figures", "data-analyst");
    expect(user.timestamp).toBe("2026-12-13T23:41:05.000Z");
    expect(reply.timestamp).toBe("2026-12-13T23:42:20.000Z");
    expect(reply.mode).toBe("data-analyst");
  });

  it("shows WITA with day/month/year and hours and minutes across UTC date boundaries", () => {
    expect(formatChatTimestamp("2026-12-13T23:41:59Z")).toBe("14/12/2026 07:41 WITA");
    expect(formatChatTimestamp("2026-12-13T16:00:00Z")).toBe("14/12/2026 00:00 WITA");
    expect(formatChatTimestamp("2026-12-14T07:41:00+08:00")).toBe("14/12/2026 07:41 WITA");
  });

  it("does not invent times for historic or seeded messages", () => {
    expect(formatChatTimestamp()).toBe("Time not recorded");
    expect(formatChatTimestamp("not a date")).toBe("Time not recorded");
    expect(chatMessageHeading({ role: "user", content: "Historic prompt" })).toBe("User (Time not recorded)");
  });

  it("keeps both timestamps unchanged when logging later reply chunks", async () => {
    const user = { role: "user" as const, content: "Prompt", timestamp: "2026-12-13T23:41:05Z" };
    const reply = { role: "assistant" as const, content: "Partial", timestamp: "2026-12-13T23:42:20Z" };
    await logConversation({ conversationId: "timestamp-test", title: "Test", messages: [user, reply] });
    await logConversation({ conversationId: "timestamp-test", title: "Test", messages: [user, { ...reply, content: "Full reply" }] });
    await flushConversationLog("timestamp-test");
    const payload = invokeUserData.mock.calls.at(-1)?.[1];
    expect(payload.conversation.messages).toEqual([user, { ...reply, content: "Full reply" }]);
    expect(chatMessageHeading(reply)).toBe("REID (14/12/2026 07:42 WITA)");
  });
});