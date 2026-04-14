const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const tenantId = 'e29b41d4-a716-4466-5544-000000000001';
  const creds = await prisma.vaultCredential.findMany({
    where: { tenantId }
  });
  console.log('Credentials found:', creds.map(c => c.serviceName));
}

main().catch(console.error).finally(() => prisma.$disconnect());
