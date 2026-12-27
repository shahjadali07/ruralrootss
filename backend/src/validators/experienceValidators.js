const { z } = require("zod");
const {
  EXPERIENCE_CATEGORIES,
  DIFFICULTY_LEVELS,
} = require("../models/RuralExperience");

function parseBoolean(val) {
  if (typeof val === "boolean") return val;
  if (typeof val === "string") {
    const normalized = val.trim().toLowerCase();
    if (normalized === "true") return true;
    if (normalized === "false") return false;
  }
  return false;
}

const createExperienceSchema = z
  .object({
    experienceName: z
      .string({ required_error: "Experience name is required" })
      .trim()
      .min(2, "Experience name must be at least 2 characters")
      .max(140, "Experience name cannot exceed 140 characters"),
    category: z.enum(EXPERIENCE_CATEGORIES, {
      errorMap: () => ({ message: "Please select a valid experience category" }),
    }),
    shortDescription: z
      .string({ required_error: "Short description is required" })
      .trim()
      .min(10, "Short description must be at least 10 characters")
      .max(300, "Short description cannot exceed 300 characters"),
    detailedDescription: z
      .string({ required_error: "Detailed description is required" })
      .trim()
      .min(20, "Detailed description must be at least 20 characters")
      .max(3000, "Detailed description cannot exceed 3000 characters"),
    duration: z
      .string({ required_error: "Duration is required" })
      .trim()
      .min(2, "Duration is required")
      .max(60),
    suitableAgeGroup: z.string().trim().max(80).optional().default("All Ages"),
    difficultyLevel: z
      .enum(DIFFICULTY_LEVELS)
      .optional()
      .default("Easy"),
    seasonalAvailability: z
      .string()
      .trim()
      .max(120)
      .optional()
      .default("Year-round"),
    bestTimeToExperience: z
      .string()
      .trim()
      .max(80)
      .optional()
      .default("Morning"),
    maxParticipants: z.coerce
      .number()
      .int()
      .min(1, "Max participants must be at least 1")
      .optional()
      .default(10),
    isFree: z.preprocess(parseBoolean, z.boolean()).optional().default(false),
    pricePerPerson: z.coerce
      .number()
      .min(0, "Price per person cannot be negative")
      .optional()
      .default(0),
    additionalCharges: z.string().trim().max(200).optional().default(""),
    location: z
      .string({ required_error: "Experience location is required" })
      .trim()
      .min(2, "Experience location is required")
      .max(200),
    farmId: z.string().trim().optional().default(""),
    whatVisitorsWillDo: z
      .string({ required_error: "What visitors will do is required" })
      .trim()
      .min(5, "Please describe what visitors will do")
      .max(1500),
    whatIsIncluded: z.string().trim().max(800).optional().default(""),
    whatVisitorsShouldBring: z.string().trim().max(600).optional().default(""),
    safetyInstructions: z.string().trim().max(800).optional().default(""),
  })
  .superRefine((data, ctx) => {
    if (!data.isFree && (data.pricePerPerson === undefined || data.pricePerPerson <= 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["pricePerPerson"],
        message: "Price per person must be greater than 0 for paid experiences",
      });
    }
  });

const updateExperienceSchema = z.object({
  experienceName: z.string().trim().min(2).max(140).optional(),
  category: z.enum(EXPERIENCE_CATEGORIES).optional(),
  shortDescription: z.string().trim().min(10).max(300).optional(),
  detailedDescription: z.string().trim().min(20).max(3000).optional(),
  duration: z.string().trim().min(2).max(60).optional(),
  suitableAgeGroup: z.string().trim().max(80).optional(),
  difficultyLevel: z.enum(DIFFICULTY_LEVELS).optional(),
  seasonalAvailability: z.string().trim().max(120).optional(),
  bestTimeToExperience: z.string().trim().max(80).optional(),
  maxParticipants: z.coerce.number().int().min(1).optional(),
  isFree: z.preprocess(parseBoolean, z.boolean()).optional(),
  pricePerPerson: z.coerce.number().min(0).optional(),
  additionalCharges: z.string().trim().max(200).optional(),
  location: z.string().trim().min(2).max(200).optional(),
  farmId: z.string().trim().optional(),
  whatVisitorsWillDo: z.string().trim().min(5).max(1500).optional(),
  whatIsIncluded: z.string().trim().max(800).optional(),
  whatVisitorsShouldBring: z.string().trim().max(600).optional(),
  safetyInstructions: z.string().trim().max(800).optional(),
  retainedImages: z
    .preprocess((val) => {
      if (Array.isArray(val)) return val.map(String);
      if (typeof val === "string" && val.trim().startsWith("[")) {
        try {
          return JSON.parse(val);
        } catch {
          return [];
        }
      }
      return [];
    }, z.array(z.string()))
    .optional(),
});

module.exports = {
  createExperienceSchema,
  updateExperienceSchema,
};
