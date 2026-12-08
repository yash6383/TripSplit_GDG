import { z } from "zod";

export const transportModeSchema = z.enum([
  "car",
  "bus",
  "train",
  "flight",
  "bike",
  "walking",
]);

export const latitudeSchema = z
  .number({ error: "Latitude must be a number" })
  .finite("Latitude must be finite")
  .min(-90, "Latitude must be >= -90")
  .max(90, "Latitude must be <= 90");

export const longitudeSchema = z
  .number({ error: "Longitude must be a number" })
  .finite("Longitude must be finite")
  .min(-180, "Longitude must be >= -180")
  .max(180, "Longitude must be <= 180");

export const stopInputSchema = z.object({
  name: z.string().trim().min(1, "Stop name is required").max(120),
  address: z.string().trim().max(300).optional().default(""),
  latitude: latitudeSchema,
  longitude: longitudeSchema,
  arrivalAt: z.string().datetime({ offset: true }).nullable().optional(),
  departureAt: z.string().datetime({ offset: true }).nullable().optional(),
  durationMinutes: z
    .number()
    .int()
    .min(0, "Duration cannot be negative")
    .nullable()
    .optional(),
  notes: z.string().trim().max(500).nullable().optional(),
});

export const createTripSchema = z
  .object({
    name: z.string().trim().min(2, "Trip name is required").max(120),
    origin: z.string().trim().min(2, "Origin is required").max(120),
    destination: z.string().trim().min(2, "Destination is required").max(120),
    startDate: z.string().min(1, "Start date is required"),
    endDate: z.string().min(1, "End date is required"),
    currency: z.string().trim().min(3).max(5).default("INR"),
  })
  .refine((data) => data.endDate >= data.startDate, {
    message: "End date must be on or after start date",
    path: ["endDate"],
  });
