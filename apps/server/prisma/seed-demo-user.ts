import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '../generated/client';

const prisma = new PrismaClient({
  datasourceUrl: process.env.DIRECT_URL || process.env.DATABASE_URL,
});

async function main() {
  const passwordHash = await bcrypt.hash('TwiggyDemo2026!', 10);
  await prisma.user.upsert({
    where: { email: 'demo@twiggy.app' },
    update: {
      passwordHash,
      name: 'Twiggy Demo Customer',
      role: 'USER',
    },
    create: {
      email: 'demo@twiggy.app',
      passwordHash,
      name: 'Twiggy Demo Customer',
      city: 'Bengaluru',
      address: 'Indiranagar, Bengaluru',
      diet: 'veg',
      allergens: JSON.stringify(['peanut']),
      defaultBudget: 800,
      role: 'USER',
      lat: 12.9716,
      lng: 77.5946,
    },
  });
  console.log('Demo customer account is ready.');
}

main()
  .catch((error) => {
    console.error('Could not create demo customer account:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
