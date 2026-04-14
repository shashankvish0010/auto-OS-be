import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  const tenants = await prisma.tenant.findMany();
  console.log('Tenants:', JSON.stringify(tenants, null, 2));
  
  const credentials = await prisma.vaultCredential.findMany();
  console.log('Credentials:', JSON.stringify(credentials, null, 2));
}

main().catch(console.error).finally(() => prisma.$disconnect());
