import { z } from "zod";

const emailRegex =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*$/;

export const signupBodySchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  email: z
    .string()
    .trim()
    .max(255)
    .regex(emailRegex, "Invalid email format"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(72, "Password is too long"),
});

export const verifyOtpSchema = z.object({
  email: z
    .string()
    .trim()
    .max(255)
    .regex(emailRegex, "Invalid email format"),
  otp: z.string().trim().regex(/^\d{6}$/, "OTP must be 6 digits"),
});

export const loginBodySchema = z.object({
  email: z.string().trim().email("Invalid email").max(255),
  password: z.string().min(1, "Password is required").max(72),
});

export const createTaskSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(500),
  category: z
    .string()
    .trim()
    .min(1, "Category is required")
    .max(50)
    .default("Personal"),
  dueDate: z
    .string()
    .datetime({ offset: true })
    .optional()
    .or(z.literal("")),
});

export const updateTaskSchema = z
  .object({
    title: z.string().trim().min(1).max(500).optional(),
    completed: z.boolean().optional(),
    category: z.string().trim().min(1).max(50).optional(),
    dueDate: z.string().datetime({ offset: true }).nullable().optional(),
  })
  .refine(
    (data) =>
      data.title !== undefined ||
      data.completed !== undefined ||
      data.category !== undefined ||
      data.dueDate !== undefined,
    "No valid fields provided for update",
  );
