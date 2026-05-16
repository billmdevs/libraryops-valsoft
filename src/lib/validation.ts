import { z } from "zod";

const currentYear = new Date().getFullYear();

const optionalTrimmed = z
  .string()
  .trim()
  .transform((value) => (value.length ? value : null));

export const bookInputSchema = z.object({
  title: z.string().trim().min(1, "Title is required.").max(160),
  author: z.string().trim().min(1, "Author is required.").max(160),
  isbn: optionalTrimmed.refine((value) => !value || /^[0-9Xx-]{8,20}$/.test(value), "ISBN should be 8-20 ISBN characters."),
  year: z
    .string()
    .trim()
    .transform((value) => (value ? Number.parseInt(value, 10) : null))
    .refine((value) => value === null || (Number.isInteger(value) && value >= 0 && value <= currentYear + 1), {
      message: "Year must be a valid publication year."
    }),
  category: z.string().trim().min(1).max(80).default("General Collection"),
  tags: z.string().trim().max(240).default(""),
  shelf: z.string().trim().min(1).max(40).default("GEN-NEW"),
  coverUrl: optionalTrimmed.refine((value) => !value || /^https?:\/\//.test(value), "Cover URL must start with http or https."),
  description: optionalTrimmed
});

export const copyInputSchema = z.object({
  barcode: z
    .string()
    .trim()
    .min(1, "Barcode is required.")
    .max(60)
    .regex(/^[A-Za-z0-9._-]+$/, "Barcode can contain letters, numbers, dots, dashes, and underscores."),
  condition: z.enum(["GOOD", "FAIR", "NEEDS_REPAIR"]).default("GOOD")
});

export const checkoutInputSchema = z.object({
  copyId: z.string().trim().min(1, "Choose a copy to check out."),
  days: z
    .string()
    .trim()
    .default("14")
    .transform((value) => Number.parseInt(value || "14", 10))
    .refine((value) => Number.isInteger(value) && value >= 1 && value <= 60, "Loan days must be between 1 and 60."),
  notes: z.string().trim().max(500).optional()
});

export function formString(formData: FormData, key: string, fallback = "") {
  const value = formData.get(key);
  return typeof value === "string" ? value : fallback;
}

export function parseBookInput(formData: FormData) {
  return bookInputSchema.parse({
    title: formString(formData, "title"),
    author: formString(formData, "author"),
    isbn: formString(formData, "isbn"),
    year: formString(formData, "year"),
    category: formString(formData, "category", "General Collection"),
    tags: formString(formData, "tags"),
    shelf: formString(formData, "shelf", "GEN-NEW"),
    coverUrl: formString(formData, "coverUrl"),
    description: formString(formData, "description")
  });
}

export function parseCopyInput(formData: FormData, fallbackBarcode?: string) {
  return copyInputSchema.parse({
    barcode: formString(formData, "barcode", fallbackBarcode ?? ""),
    condition: formString(formData, "condition", "GOOD")
  });
}

export function parseCheckoutInput(formData: FormData) {
  return checkoutInputSchema.parse({
    copyId: formString(formData, "copyId"),
    days: formString(formData, "days", "14"),
    notes: formString(formData, "notes")
  });
}

export function friendlyError(error: unknown) {
  if (error instanceof z.ZodError) {
    return error.issues[0]?.message ?? "Please check the submitted fields.";
  }

  if (error instanceof Error) return error.message;
  return "Something went wrong.";
}
