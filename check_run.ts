import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  const run = await prisma.workflowRun.findFirst({
    where: { triggerRunId: { contains: 'run_cmnimrugwhohg0ok8ihlri8tf' } },
    include: {
      workflowVersion: {
        include: {
          steps: {
            include: {
              agent: true
            }
          }
        }
      }
    }
  });
  
  if (run) {
    console.log('Run Found:', run.id);
    console.log('Steps:', run.workflowVersion.steps.map(s => ({
      stepOrder: s.stepOrder,
      agentName: s.agent.name
    })));
  } else {
    console.log('Run not found in DB with that Trigger ID.');
  }
}

main().catch(console.error).finally(() => prisma.$disconnect());
