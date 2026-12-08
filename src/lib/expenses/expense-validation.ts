import { z } from "zod";

export const expenseCategorySchema = z.enum([
  "stay",
  "food",
  "transport",
  "activities",
  "shopping",
  "other",
]);

export const splitTypeSchema = z.enum(["equal", "exact"]);

export const expenseTypeSchema = z.enum(["regular", "fixed"]);

export const expenseFormSchema = z.object({
  title: z.string().trim().min(1, "Expense title is required").max(140),
  description: z.string().trim().max(500).optional().default(""),
  amountInput: z.string().trim().min(1, "Amount is required"),
  category: expenseCategorySchema,
  expenseDate: z.string().min(1, "Expense date and time are required"),
  paidByMemberId: z.string().uuid("Select who paid"),
  splitType: splitTypeSchema,
  expenseType: expenseTypeSchema,
});
