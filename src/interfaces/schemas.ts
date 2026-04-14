import { z } from 'zod';

export const PlannerInputSchema = z.object({
  tenantId: z.string().uuid(),
  requestPrompt: z.string().min(10, 'Prompt must be at least 10 characters long.'),
  parameters: z.record(z.string(), z.any()).optional(),
});

export type PlannerInput = z.infer<typeof PlannerInputSchema>;

export const GraphStateSchema = z.object({
  tenantId: z.string().uuid(),
  runId: z.string().uuid(),
  prompt: z.string(),
  arollScript: z.string().optional(),
  baseImageUrl: z.string().url().optional(),
  rawVideoUrl: z.string().url().optional(),
  finalCompositedVideo: z.string().url().optional(),
  errors: z.array(z.string()).optional(),
  sessionCookie: z.string().optional(),
});

export type GraphState = z.infer<typeof GraphStateSchema>;

export interface TenantContext {
  tenantId: string;
}
