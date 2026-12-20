import { z } from "zod";
import { MAX_WISH_INR } from "./wish-policy";
export const itemInput = z.object({
  title: z.string().trim().min(3).max(90),
  category: z.string().trim().min(2).max(40).default("A LITTLE WISH"),
  imageUrl: z
    .string()
    .trim()
    .url()
    .max(2048)
    .refine((v) => v.startsWith("https://"), "Use an HTTPS image URL."),
  targetInr: z
    .number()
    .int()
    .min(1)
    .max(MAX_WISH_INR, "🎅 Santa’s sleigh has a ₹5,000 limit per wish."),
  note: z.string().trim().min(3).max(300),
  amazonUrl: z
    .string()
    .url()
    .max(500)
    .refine((v) => {
      try {
        return (
          new URL(v).hostname === "www.amazon.in" ||
          new URL(v).hostname === "amazon.in"
        );
      } catch {
        return false;
      }
    }, "Use an Amazon.in URL."),
});
