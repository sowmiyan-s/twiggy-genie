import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '../generated/client';

const prisma = new PrismaClient({
  datasourceUrl: process.env.DIRECT_URL || process.env.DATABASE_URL,
});

interface RawRestaurant {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  lat: number;
  lng: number;
  rating: number;
  open_hours: string;
  is_open: boolean;
  price_band: number;
}

interface RawDish {
  id: string;
  restaurant_id: string;
  name: string;
  veg_type: string;
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  price: number;
  prep_minutes: number;
  rating: number;
}

export async function seedDatabase(client: PrismaClient = prisma) {
  const dataDir = path.resolve(__dirname, '../../../data/twiggy_genie_v1');
  const restaurantsRaw: RawRestaurant[] = JSON.parse(
    fs.readFileSync(path.join(dataDir, 'restaurants.json'), 'utf8'),
  );
  const dishesRaw: RawDish[] = JSON.parse(
    fs.readFileSync(path.join(dataDir, 'dishes.json'), 'utf8'),
  );

  const restaurantData = restaurantsRaw.map((r) => ({
    id: r.id,
    name: r.name,
    city: r.city,
    cuisine: r.cuisine,
    description: r.description,
    lat: r.lat,
    lng: r.lng,
    rating: r.rating,
    openHours: r.open_hours,
    isOpen: r.is_open,
    priceBand: r.price_band,
  }));
  await client.restaurant.createMany({
    data: restaurantData,
    skipDuplicates: true,
  });

  // Bulk insert dishes in chunks (idempotent with skipDuplicates on PostgreSQL)
  const chunkSize = 500;
  for (let i = 0; i < dishesRaw.length; i += chunkSize) {
    const chunk = dishesRaw.slice(i, i + chunkSize).map((d) => ({
      id: d.id,
      restaurantId: d.restaurant_id,
      name: d.name,
      vegType: d.veg_type,
      jainFriendly: d.jain_friendly,
      spiceLevel: d.spice_level,
      allergens: JSON.stringify(d.allergens ?? []),
      price: d.price,
      prepMinutes: d.prep_minutes,
      rating: d.rating,
    }));
    await client.dish.createMany({
      data: chunk,
      skipDuplicates: true,
    });
  }

  const adminPasswordHash = await bcrypt.hash('admin', 10);
  await client.user.upsert({
    where: { email: 'admin@gmail.com' },
    update: {
      role: 'ADMIN',
      passwordHash: adminPasswordHash,
      name: 'Twiggy Admin',
    },
    create: {
      email: 'admin@gmail.com',
      passwordHash: adminPasswordHash,
      name: 'Twiggy Admin',
      city: 'Bengaluru',
      address: 'HQ Dispatch Center, Bengaluru',
      diet: 'veg',
      allergens: JSON.stringify([]),
      defaultBudget: 1000,
      role: 'ADMIN',
      lat: 12.9716,
      lng: 77.5946,
    },
  });

  const demoPasswordHash = await bcrypt.hash('TwiggyDemo2026!', 10);
  await client.user.upsert({
    where: { email: 'demo@twiggy.app' },
    update: {
      passwordHash: demoPasswordHash,
      name: 'Twiggy Demo Customer',
      role: 'USER',
    },
    create: {
      email: 'demo@twiggy.app',
      passwordHash: demoPasswordHash,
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

  const restaurantCount = await client.restaurant.count();
  const dishCount = await client.dish.count();
  return { restaurantCount, dishCount };
}

if (require.main === module) {
  seedDatabase()
    .then(({ restaurantCount, dishCount }) => {
      console.log(`Seeded ${restaurantCount} restaurants and ${dishCount} dishes.`);
    })
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
