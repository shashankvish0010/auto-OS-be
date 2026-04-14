import { randomUUID } from 'crypto';
import { VerifyResult } from './session.verification.service';

export type JobStatus = 'PENDING' | 'COMPLETE' | 'FAILED';

export interface VerificationJob {
  jobId: string;
  tenantId: string;
  serviceName: string;
  status: JobStatus;
  result?: VerifyResult;
  createdAt: number;
  completedAt?: number;
}

// In-memory store — jobs are short-lived (browser verification takes 1-3 min max).
// TTL: 15 minutes. Cleaned up on read + periodic sweep.
const JOB_TTL_MS = 15 * 60 * 1000;
const store = new Map<string, VerificationJob>();

// Sweep expired jobs every 5 minutes
setInterval(() => {
  const cutoff = Date.now() - JOB_TTL_MS;
  for (const [id, job] of store.entries()) {
    if (job.createdAt < cutoff) store.delete(id);
  }
}, 5 * 60 * 1000).unref();

export function createJob(tenantId: string, serviceName: string): VerificationJob {
  const job: VerificationJob = {
    jobId: randomUUID(),
    tenantId,
    serviceName,
    status: 'PENDING',
    createdAt: Date.now(),
  };
  store.set(job.jobId, job);
  return job;
}

export function getJob(jobId: string): VerificationJob | undefined {
  const job = store.get(jobId);
  if (!job) return undefined;
  // Evict on read if expired
  if (Date.now() - job.createdAt > JOB_TTL_MS) {
    store.delete(jobId);
    return undefined;
  }
  return job;
}

export function completeJob(jobId: string, result: VerifyResult): void {
  const job = store.get(jobId);
  if (!job) return;
  job.status = result.status === 'FAILED' ? 'FAILED' : 'COMPLETE';
  job.result = result;
  job.completedAt = Date.now();
}

export function failJob(jobId: string, reason: string): void {
  const job = store.get(jobId);
  if (!job) return;
  job.status = 'FAILED';
  job.result = { status: 'FAILED', reason };
  job.completedAt = Date.now();
}
