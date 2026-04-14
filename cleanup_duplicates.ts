import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  const triggerRunId = 'run_cmnimrugwhohg0ok8ihlri8tf';
  
  const run = await prisma.workflowRun.findFirst({
    where: { triggerRunId: { contains: triggerRunId } },
    include: { workflowVersion: true }
  });
  
  if (!run) {
    console.log('Run not found.');
    return;
  }

  const versionId = run.workflowVersionId;
  console.log(`Cleaning up duplicated steps for Version: ${versionId}`);

  // Find all steps for this version
  const steps = await prisma.workflowStep.findMany({
    where: { workflowVersionId: versionId },
    orderBy: { stepOrder: 'asc' }
  });

  console.log(`Found ${steps.length} total steps.`);

  // Keep only the first occurrence of each stepOrder (0 to 12)
  const seenStepOrders = new Set();
  const toDelete = [];

  for (const step of steps) {
    if (seenStepOrders.has(step.stepOrder)) {
      toDelete.push(step.id);
    } else {
      seenStepOrders.add(step.stepOrder);
    }
  }

  if (toDelete.length > 0) {
    console.log(`Deleting ${toDelete.length} redundant duplicate steps...`);
    await prisma.workflowStep.deleteMany({
      where: { id: { in: toDelete } }
    });
    console.log('Cleanup complete!');
  } else {
    console.log('No duplicate steps found in this version.');
  }
}

main().catch(console.error).finally(() => prisma.$disconnect());
