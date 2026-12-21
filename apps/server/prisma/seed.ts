import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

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

  for (const r of restaurantsRaw) {
    await client.restaurant.upsert({
      where: { id: r.id },
      update: {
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
      },
      create: {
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
      },
    });
  }

  // Batch dish upserts in chunks to keep SQLite fast
  const chunkSize = 200;
  for (let i = 0; i < dishesRaw.length; i += chunkSize) {
    const chunk = dishesRaw.slice(i, i + chunkSize);
    await client.$transaction(
      chunk.map((d) =>
        client.dish.upsert({
          where: { id: d.id },
          update: {
            restaurantId: d.restaurant_id,
            name: d.name,
            vegType: d.veg_type,
            jainFriendly: d.jain_friendly,
            spiceLevel: d.spice_level,
            allergens: JSON.stringify(d.allergens ?? []),
            price: d.price,
            prepMinutes: d.prep_minutes,
            rating: d.rating,
          },
          create: {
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
          },
        }),
      ),
    );
  }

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
