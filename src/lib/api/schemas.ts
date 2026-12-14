/**
 * Zod schemas for the AI routes. The coach and hypothesis inputs are strict: they carry only the
 * student's logged numbers and words. There is no field for a law id or law parameters, and any
 * unknown field (such as lawId) is rejected.
 */
import { z } from "zod";

export const ControlIdSchema = z.enum(["mass", "height", "colour", "size", "length", "releaseAngle", "rampAngle"]);
export const OutputIdSchema = z.enum(["fallTime", "impactSpeed", "period", "slideTime"]);
export const WorldIdSchema = z.enum(["drop-tower", "pendulum", "ramp"]);
export const DetectorIdSchema = z.enum([
  "CLAIM_CONTRADICTED",
  "MULTI_CHANGE",
  "FEW_VALUES",
  "NO_REPEAT",
  "NARROW_RANGE",
  "UNTESTED",
  "NO_CLAIM",
]);

const finite = z.number().finite();

export const LogRowSchema = z
  .object({
    number: z.number().int().min(1).max(10_000),
    setup: z.partialRecord(ControlIdSchema, z.union([finite, z.string().max(12)])),
    outputs: z.partialRecord(OutputIdSchema, finite),
  })
  .strict();

export const CoachInputSchema = z
  .object({
    detectorId: DetectorIdSchema,
    worldId: WorldIdSchema,
    controls: z.array(ControlIdSchema).min(1).max(7),
    outputs: z.array(OutputIdSchema).min(1).max(4),
    rows: z.array(LogRowSchema).max(8),
    hypothesisText: z.string().max(300).optional(),
  })
  .strict();

export type CoachInput = z.infer<typeof CoachInputSchema>;

export const HypothesisInputSchema = z
  .object({
    text: z.string().trim().min(1).max(300),
    worldId: WorldIdSchema,
    controls: z.array(ControlIdSchema).min(1).max(7),
    outputs: z.array(OutputIdSchema).min(1).max(4),
  })
  .strict();

export type HypothesisInput = z.infer<typeof HypothesisInputSchema>;

export const ParsedHypothesisSchema = z.object({
  variable: ControlIdSchema.nullable(),
  outcome: OutputIdSchema.nullable(),
  relation: z.enum(["positive", "negative", "none", "differs", "unclear"]),
  value: z.string().max(20).optional(),
  testable: z.boolean(),
  reason: z.string().min(1).max(300),
});

/** Grading the student's statement happens only after the final test is submitted. */
export const GradeInputSchema = z
  .object({
    lawId: z.enum(["D1", "D2", "D3", "P1", "P2", "P3", "R1", "R2", "R3", "C0"]),
    statement: z.string().trim().min(1).max(500),
  })
  .strict();

export const GradeOutputSchema = z.object({
  match: z.enum(["yes", "partly", "no"]),
  feedback: z.string().min(1).max(400),
});
