import { z } from "zod";

export const translationInputSchema = z.object({
  targetLang: z.string().min(2).max(10),
  texts: z.array(z.string().min(1).max(2000)).min(1).max(16),
}).superRefine(({ texts }, ctx) => {
  if (texts.reduce((sum, text) => sum + text.length, 0) > 12_000) {
    ctx.addIssue({ code: "custom", message: "Translation batch is too large." });
  }
});