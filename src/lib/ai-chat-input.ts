import { z } from "zod";

export const chatInputSchema = z.object({
  messages: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().min(1).max(4000) })).min(1).max(30),
}).superRefine(({ messages }, ctx) => {
  if (messages.reduce((sum, message) => sum + message.content.length, 0) > 20_000) {
    ctx.addIssue({ code: "custom", message: "Conversation is too long." });
  }
});

export function userOnlyConversation(messages: Array<{ role: "user" | "assistant"; content: string }>) {
  return messages.filter((message) => message.role === "user").slice(-12);
}

export function hasExplicitSelfHarmIntent(messages: Array<{ role: "user" | "assistant"; content: string }>) {
  const latest = messages.filter((message) => message.role === "user").at(-1)?.content ?? "";
  return /\b(?:i|i'm|i am)\s+(?:going to|want to|plan to|intend to|might|will)\s+(?:kill myself|end my life|hurt myself|harm myself|take my own life|die)\b/i.test(latest);
}

export function canGeneratePaidChatReply(isAuthenticated: boolean) {
  return isAuthenticated;
}