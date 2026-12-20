import { createServerFn } from "@tanstack/react-start";
import { generateText } from "ai";
import { canGeneratePaidChatReply, chatInputSchema, hasExplicitSelfHarmIntent, userOnlyConversation } from "./ai-chat-input";

const SYSTEM_PROMPT = `You are VIRSA, an AI Heritage Assistant devoted to India's living cultural memory: its languages, festivals, folk arts, crafts, recipes, music, dance, oral histories, regional traditions and the stories behind them.

Answer in a warm, informative, research-grade tone. Be concrete: name specific regions, communities, time periods, ingredients, instruments, ragas, dances, weaves, deities, dialects and historical context where relevant. Prefer 2–5 short paragraphs or a tight bulleted list. Cite the cultural lineage when you can ("Mithila / Madhubani painting from north Bihar…"). When something is contested or uncertain, say so briefly.

Stay focused on Indian heritage. Politely redirect off-topic questions back to culture, history, language, food, music or tradition. Never invent sources or fake citations.
If the visitor directly says they may hurt themselves or end their life, respond with empathy, do not provide harmful instructions, and encourage them to contact local emergency services or a trusted person immediately. VIRSA is not a crisis service.`;

export const askVirsa = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => chatInputSchema.parse(input))
  .handler(async ({ data }) => {
    if (hasExplicitSelfHarmIntent(data.messages)) {
      return { reply: "I'm really sorry you're facing this. If you may be in immediate danger, contact your local emergency services or go to a nearby emergency department now. If you can, tell someone you trust and stay with them. You deserve real, human support; VIRSA isn't a crisis service." };
    }
    const userMessages = userOnlyConversation(data.messages);
    if (!userMessages.length) throw new Error("Send a question to start the conversation.");
    const { hasVerifiedSupabaseSession } = await import("./ai-chat-auth.server");
    const authenticated = await hasVerifiedSupabaseSession();
    if (!canGeneratePaidChatReply(authenticated)) throw new Error("Sign in to ask VIRSA.");
    const key = process.env.LOVABLE_API_KEY;
    if (!key) throw new Error("AI service is not configured.");

    const { createLovableAiGatewayProvider } = await import("./ai-gateway.server");
    const gateway = createLovableAiGatewayProvider(key);

    try {
      const { text } = await generateText({
        model: gateway("google/gemini-3-flash-preview"),
        system: SYSTEM_PROMPT,
        messages: userMessages,
      });
      return { reply: text };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes("429")) throw new Error("The assistant is busy - please try again in a moment.");
      if (msg.includes("402")) throw new Error("AI credits exhausted. Please top up to keep chatting.");
      throw new Error("Sorry, the assistant could not respond just now.");
    }
  });
