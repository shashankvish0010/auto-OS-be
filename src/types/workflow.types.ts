import { z } from 'zod';

export type ExecutionStatus = 'COMPLETE' | 'WAITING' | 'FAILED';

export const WorkflowNodeResultSchema = z.object({
  status: z.enum(['COMPLETE', 'WAITING', 'FAILED']),
  result: z.string(),
  reason: z.string().optional(),
  requiredInput: z.object({
    type: z.string(),
    message: z.string(),
    fields: z.array(z.string()).optional()
  }).optional(),
  metadata: z.record(z.any()).optional()
});

export type WorkflowNodeResult = z.infer<typeof WorkflowNodeResultSchema>;

export interface OSKernelState {
  globalPrompt: string;
  lastResult: WorkflowNodeResult | null;
  nodeOutputs: Record<string, WorkflowNodeResult>;
  nodeStatus: Record<string, 'COMPLETE' | 'WAITING' | 'FAILED'>;
  tenantId: string;
  runId: string;
  error?: string | null;
}
