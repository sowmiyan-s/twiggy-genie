import 'dotenv/config';
import { PrismaClient } from '../generated/client';

const prisma = new PrismaClient();

async function main() {
  const prefix = 'Customer Help Request: ';
  const events = await prisma.orderEvent.findMany({ where: { message: { startsWith: prefix } } });
  for (const event of events) {
    await prisma.supportTicket.upsert({
      where: { id: event.id },
      create: { id: event.id, orderId: event.orderId, message: event.message.slice(prefix.length), createdAt: event.createdAt },
      update: {},
    });
  }
  console.log(`Checked ${events.length} historical support requests.`);
}

main().finally(() => prisma.$disconnect());
