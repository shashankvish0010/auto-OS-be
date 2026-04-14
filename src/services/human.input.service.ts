import { logger } from '../utils/logger';
import { VaultService } from './vault.service';
import { SessionVerificationService } from './session.verification.service';

const prisma = () => VaultService.getPrisma();

export class HumanInputService {
  /**
   * Request a missing credential or a manual approval from the user.
   * This pauses the workflow logically until the action is resolved.
   */
  public static async requestAction(
    runId: string,
    type: 'MISSING_CREDENTIALS' | 'HUMAN_APPROVAL',
    description: string,
    requiredFields: string[] = [],
    serviceName?: string
  ) {
    logger.warn(`OS Kernel: Human Input Required for Run ${runId}. Type: ${type}`);

    // Store serviceName as a structured field in the JSON payload so resolveAction
    // can read it back without parsing free-text description (injection-safe).
    const fieldsPayload = {
      requiredFields,
      ...(serviceName ? { serviceName } : {})
    };

    // Create the Action Required record
    const action = await prisma().actionRequired.create({
      data: {
        runId,
        type,
        description,
        fields: fieldsPayload,
        status: 'PENDING'
      }
    });

    // Update the WorkflowRun status to "PAUSED"
    await prisma().workflowRun.update({
      where: { id: runId },
      data: { status: 'PAUSED' }
    });

    return action;
  }

  /**
   * Request an OTP/2FA code from the user during pre-workflow credential verification.
   * This is NOT tied to a WorkflowRun — it exists so users can verify platform logins
   * before launching a workflow. The live browser sessionId is stored so the OTP page
   * can be re-attached to when the user submits the code.
   *
   * Returns the created ActionRequired ID for the frontend to poll/submit against.
   */
  public static async requestVerificationAction(
    tenantId:        string,
    browserSessionId: string,
    serviceName:     string,
    description:     string,
    requiredFields:  string[] = [],
  ): Promise<string> {
    const action = await prisma().actionRequired.create({
      data: {
        runId:            null,   // not tied to a workflow run
        tenantId,
        browserSessionId,
        type:             'OTP_REQUIRED',
        description,
        fields:           { requiredFields, serviceName },
        status:           'PENDING',
      },
    });
    logger.warn(`[HumanInput] OTP required for ${serviceName}. ActionRequired ID: ${action.id}`);
    return action.id;
  }

  /**
   * Resolve an action (e.g. user submitted their LinkedIn password or OTP code).
   */
  public static async resolveAction(
    actionId: string,
    payload: Record<string, any>
  ) {
    const action = await prisma().actionRequired.findUnique({
      where: { id: actionId },
      include: { run: true }
    });

    if (!action || action.status !== 'PENDING') {
      throw new Error("Action not found or already resolved.");
    }

    logger.info(`Resolving Human Action ${actionId} (type: ${action.type})`);

    // ------------------------------------------------------------------
    // OTP_REQUIRED — re-attach to the live Browserbase session and submit
    // ------------------------------------------------------------------
    if (action.type === 'OTP_REQUIRED') {
      const fields = action.fields as { requiredFields?: string[]; serviceName?: string };
      const serviceName     = fields?.serviceName;
      const browserSessionId = action.browserSessionId;
      const otp             = payload.otp;

      if (!serviceName || !browserSessionId || !otp) {
        throw new Error('OTP_REQUIRED resolve payload must include { otp } and the action must have serviceName + browserSessionId stored.');
      }

      // Re-attach to the live Browserbase session and submit the OTP
      const result = await SessionVerificationService.submitOtpToLiveSession(
        browserSessionId,
        String(otp),
        serviceName,
      );

      if (result === 'FAILED') {
        // Mark as FAILED so the frontend knows to ask again
        await prisma().actionRequired.update({
          where: { id: actionId },
          data:  { status: 'FAILED' },
        });
        throw new Error(`OTP verification failed for ${serviceName}. The code may be expired or incorrect.`);
      }

      // Mark resolved — credentials are now persisted in the Browserbase context
      await prisma().actionRequired.update({
        where: { id: actionId },
        data:  { status: 'RESOLVED' },
      });

      return { success: true, status: 'VERIFIED', runId: null };
    }

    // ------------------------------------------------------------------
    // MISSING_CREDENTIALS — save credential to Vault, resume workflow run
    // ------------------------------------------------------------------
    if (action.type === 'MISSING_CREDENTIALS') {
      // run is non-null for MISSING_CREDENTIALS actions
      const tenantId = action.run!.tenantId;
      const fields = action.fields as { requiredFields?: string[]; serviceName?: string };
      const serviceName = fields?.serviceName;
      if (!serviceName) {
        throw new Error(`Cannot resolve MISSING_CREDENTIALS action ${actionId}: serviceName was not stored at creation time.`);
      }

      const rawCredential = JSON.stringify(payload);
      await VaultService.storeCredential({ tenantId }, serviceName.toUpperCase(), rawCredential);
    }

    // Mark action as resolved
    await prisma().actionRequired.update({
      where: { id: actionId },
      data:  { status: 'RESOLVED' }
    });

    // Resume the WorkflowRun if this was a run-bound action
    if (action.runId) {
      await prisma().workflowRun.update({
        where: { id: action.runId },
        data:  { status: 'RUNNING' }
      });
    }

    // In a real scenario, we would trigger a "Resume" signal to Trigger.dev here
    return { success: true, runId: action.runId };
  }
}

