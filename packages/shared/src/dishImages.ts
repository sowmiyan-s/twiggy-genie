/**
 * Exact, dish-specific image mapping for all unique dish bases and cuisines
 * in data/twiggy_genie_v1 (3,000 dishes, 120 restaurants).
 *
 * Shared across web UI, REST API, and MCP server so image cards are consistent everywhere.
 */

const UNSPLASH = {
  biryani:
    'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=640&q=80',
  butterChicken:
    'https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?auto=format&fit=crop&w=640&q=80',
  curryBowl:
    'https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=640&q=80',
  dosa:
    'https://images.unsplash.com/photo-1668236543090-82eba5ee5976?auto=format&fit=crop&w=640&q=80',
  friedRice:
    'https://images.unsplash.com/photo-1603133872878-684f208fb84b?auto=format&fit=crop&w=640&q=80',
  idliSambar:
    'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=640&q=80',
  naanCurry:
    'https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=640&q=80',
  noodles:
    'https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=640&q=80',
  paneerTikka:
    'https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?auto=format&fit=crop&w=640&q=80',
  samosa:
    'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=640&q=80',
  tandoori:
    'https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?auto=format&fit=crop&w=640&q=80',
  thali:
    'https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=640&q=80',
  momos:
    'https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&w=640&q=80',
  cakeDessert:
    'https://images.unsplash.com/photo-1551024601-bec78aea704b?auto=format&fit=crop&w=640&q=80',
  iceCream:
    'https://images.unsplash.com/photo-1563805042-7684c019e1cb?auto=format&fit=crop&w=640&q=80',
  healthySalad:
    'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=640&q=80',
  grilledChickenBowl:
    'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=640&q=80',
} as const;

const DISH_EXACT_IMAGES: Record<string, string> = {
  // Biryani
  'hyderabadi chicken biryani':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7c/Hyderabadi_Chicken_Biryani.jpg/640px-Hyderabadi_Chicken_Biryani.jpg',
  'mutton biryani': UNSPLASH.biryani,
  'egg biryani':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5a/%22Hyderabadi_Dum_Biryani%22.jpg/640px-%22Hyderabadi_Dum_Biryani%22.jpg',
  'paneer biryani':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5a/%22Hyderabadi_Dum_Biryani%22.jpg/640px-%22Hyderabadi_Dum_Biryani%22.jpg',
  'veg dum biryani': UNSPLASH.biryani,

  // North Indian
  'aloo paratha':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1e/Triangle_paratha_%28cropped%29.JPG/640px-Triangle_paratha_%28cropped%29.JPG',
  'butter chicken': UNSPLASH.butterChicken,
  'chole bhature':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9e/Chole_Bhature_from_Nagpur.JPG/640px-Chole_Bhature_from_Nagpur.JPG',
  'dal makhani':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/69/Punjabi_style_Dal_Makhani.jpg/640px-Punjabi_style_Dal_Makhani.jpg',
  'jeera rice':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5e/Jeera-rice.JPG/640px-Jeera-rice.JPG',
  'kadai paneer':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7d/Kadai_Paneer-Delhi-12.jpg/640px-Kadai_Paneer-Delhi-12.jpg',
  'paneer butter masala':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ad/Shahi_panner.jpg/640px-Shahi_panner.jpg',
  'rogan josh':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/67/Rogan_Josh_Kashmiri.jpg/640px-Rogan_Josh_Kashmiri.jpg',
  'veg thali': UNSPLASH.thali,

  // South Indian
  'chettinad chicken':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/db/Chettinad_Chicken_Fry-Home-AndhraPradesh-005.jpg/640px-Chettinad_Chicken_Fry-Home-AndhraPradesh-005.jpg',
  'idli sambar':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/11/Idli_Sambar.JPG/640px-Idli_Sambar.JPG',
  'lemon rice':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f4/Chitranna_and_Payasa.jpg/640px-Chitranna_and_Payasa.jpg',
  'masala dosa': UNSPLASH.dosa,
  'mysore masala dosa':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/ba/Masala_Dosa_2023.jpg/640px-Masala_Dosa_2023.jpg',
  'medu vada':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1b/Medu_Vada.JPG/640px-Medu_Vada.JPG',
  'rava upma':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/86/A_photo_of_Upma.jpg/640px-A_photo_of_Upma.jpg',

  // Street Food
  'bhel puri':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/45/Behael_Puri_%286105489342%29.jpg/640px-Behael_Puri_%286105489342%29.jpg',
  'chicken kathi roll':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fc/Kolkata_Rolls.jpg/640px-Kolkata_Rolls.jpg',
  dabeli:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/62/Daabeli.JPG/640px-Daabeli.JPG',
  'pani puri':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e9/Pani_Puri1.JPG/640px-Pani_Puri1.JPG',
  'pav bhaji':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4a/Bambayya_Pav_bhaji.jpg/640px-Bambayya_Pav_bhaji.jpg',
  'vada pav':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4e/Vada_Pav-Indian_street_food.JPG/640px-Vada_Pav-Indian_street_food.JPG',

  // Chinese
  'chilli paneer': UNSPLASH.paneerTikka,
  'egg fried rice': UNSPLASH.friedRice,
  'kung pao chicken':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c2/Kung-pao-shanghai.jpg/640px-Kung-pao-shanghai.jpg',
  'schezwan fried rice':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c3/Koh_Mak%2C_Thailand%2C_Fried_rice_with_seafood%2C_Thai_fried_rice.jpg/640px-Koh_Mak%2C_Thailand%2C_Fried_rice_with_seafood%2C_Thai_fried_rice.jpg',
  'veg hakka noodles': UNSPLASH.noodles,
  'veg manchurian':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bb/Chicken_Manchurian_%28Hyderabad_Style%29_%2811960049916%29.jpg/640px-Chicken_Manchurian_%28Hyderabad_Style%29_%2811960049916%29.jpg',

  // Seafood
  'crab masala':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/64/Caril_de_caranguejo.jpg/640px-Caril_de_caranguejo.jpg',
  'fish fry':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/87/Fried_Fish_and_French_Fries.jpg/640px-Fried_Fish_and_French_Fries.jpg',
  'prawn curry':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4d/Shrimp_curry_on_plate.jpg/640px-Shrimp_curry_on_plate.jpg',

  // Healthy
  'grilled chicken bowl': UNSPLASH.grilledChickenBowl,
  'millet khichdi':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/63/Dall_Khichdi.jpg/640px-Dall_Khichdi.jpg',
  'paneer tikka salad':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f2/Paneer_tikka.jpg/640px-Paneer_tikka.jpg',
  'quinoa salad': UNSPLASH.healthySalad,
  'sprouts chaat':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a0/Dahi_puri%2C_Doi_phuchka.jpg/640px-Dahi_puri%2C_Doi_phuchka.jpg',

  // Desserts
  'chocolate brownie':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/68/Chocolatebrownie.JPG/640px-Chocolatebrownie.JPG',
  'fruit custard':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/74/Fruktsallad_%28Fruit_salad%29.jpg/640px-Fruktsallad_%28Fruit_salad%29.jpg',
  'gulab jamun':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c1/Gulab-jamun-wallpaper-1.jpg/640px-Gulab-jamun-wallpaper-1.jpg',
  'peanut chikki':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6c/Peanut_Chikki.JPG/640px-Peanut_Chikki.JPG',
  rasmalai:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ae/Ras_Malai_2.JPG/640px-Ras_Malai_2.JPG',
};

const CUISINE_IMAGES: Record<string, string> = {
  biryani: UNSPLASH.biryani,
  chinese: UNSPLASH.noodles,
  desserts: DISH_EXACT_IMAGES['gulab jamun'],
  healthy: UNSPLASH.healthySalad,
  'north indian': UNSPLASH.butterChicken,
  seafood: DISH_EXACT_IMAGES['prawn curry'],
  'south indian': UNSPLASH.dosa,
  'street food': DISH_EXACT_IMAGES['pav bhaji'],
};

const KEYWORD_RULES: Array<[RegExp, string]> = [
  [/biryani|pulao|dum/i, UNSPLASH.biryani],
  [/dosa|uttapam|appam|pesarattu/i, UNSPLASH.dosa],
  [/idli|sambar/i, DISH_EXACT_IMAGES['idli sambar']],
  [/vada\s*pav/i, DISH_EXACT_IMAGES['vada pav']],
  [/vada|pongal/i, DISH_EXACT_IMAGES['medu vada']],
  [/upma/i, DISH_EXACT_IMAGES['rava upma']],
  [/pav\s*bhaji/i, DISH_EXACT_IMAGES['pav bhaji']],
  [/pani\s*puri|golgappa/i, DISH_EXACT_IMAGES['pani puri']],
  [/bhel/i, DISH_EXACT_IMAGES['bhel puri']],
  [/dabeli/i, DISH_EXACT_IMAGES.dabeli],
  [/roll|kathi/i, DISH_EXACT_IMAGES['chicken kathi roll']],
  [/samosa|pakora/i, UNSPLASH.samosa],
  [/chaat/i, DISH_EXACT_IMAGES['sprouts chaat']],
  [/chole|bhature/i, DISH_EXACT_IMAGES['chole bhature']],
  [/dal\s*makhani|\bdal\b/i, DISH_EXACT_IMAGES['dal makhani']],
  [/paratha|roti|naan|kulcha/i, DISH_EXACT_IMAGES['aloo paratha']],
  [/rogan\s*josh|mutton/i, DISH_EXACT_IMAGES['rogan josh']],
  [/kadai\s*paneer/i, DISH_EXACT_IMAGES['kadai paneer']],
  [/paneer\s*butter/i, DISH_EXACT_IMAGES['paneer butter masala']],
  [/paneer|tikka/i, UNSPLASH.paneerTikka],
  [/butter\s*chicken|makhani/i, UNSPLASH.butterChicken],
  [/chettinad/i, DISH_EXACT_IMAGES['chettinad chicken']],
  [/crab/i, DISH_EXACT_IMAGES['crab masala']],
  [/prawn|shrimp/i, DISH_EXACT_IMAGES['prawn curry']],
  [/fish/i, DISH_EXACT_IMAGES['fish fry']],
  [/kung\s*pao/i, DISH_EXACT_IMAGES['kung pao chicken']],
  [/manchurian/i, DISH_EXACT_IMAGES['veg manchurian']],
  [/noodle|hakka|chowmein/i, UNSPLASH.noodles],
  [/fried\s*rice|schezwan/i, UNSPLASH.friedRice],
  [/momo|dumpling/i, UNSPLASH.momos],
  [/jeera\s*rice/i, DISH_EXACT_IMAGES['jeera rice']],
  [/lemon\s*rice|chitranna/i, DISH_EXACT_IMAGES['lemon rice']],
  [/khichdi/i, DISH_EXACT_IMAGES['millet khichdi']],
  [/quinoa|salad/i, UNSPLASH.healthySalad],
  [/grilled\s*chicken|bowl/i, UNSPLASH.grilledChickenBowl],
  [/brownie|chocolate/i, DISH_EXACT_IMAGES['chocolate brownie']],
  [/custard|fruit/i, DISH_EXACT_IMAGES['fruit custard']],
  [/gulab|jamun/i, DISH_EXACT_IMAGES['gulab jamun']],
  [/rasmalai|ras\s*malai/i, DISH_EXACT_IMAGES.rasmalai],
  [/chikki|peanut/i, DISH_EXACT_IMAGES['peanut chikki']],
  [/ice\s*cream|kulfi/i, UNSPLASH.iceCream],
  [/cake|pastry|dessert/i, UNSPLASH.cakeDessert],
  [/thali|meal|combo/i, UNSPLASH.thali],
  [/tandoor|kebab/i, UNSPLASH.tandoori],
  [/curry|masala|gravy/i, UNSPLASH.curryBowl],
];

export const ALL_FOOD_IMAGE_URLS = Object.values(DISH_EXACT_IMAGES);

/**
 * Distinct restaurant, cafe, bakery, and street-stall photos for shop cards
 * and headers (kept separate from dish/food close-up photos).
 */
const RESTAURANT_SHOP_PHOTOS = {
  modernDining:
    'https://images.unsplash.com/photo-1556745750-68295fefafc5?auto=format&fit=crop&w=640&q=80',
  biryaniHouse1:
    'https://commons.wikimedia.org/wiki/Special:FilePath/Paradise_Food_Court.jpg?width=640',
  biryaniHouse2:
    'https://commons.wikimedia.org/wiki/Special:FilePath/Paradise_hyd_restaurant.jpg?width=640',
  northIndian1:
    'https://commons.wikimedia.org/wiki/Special:FilePath/Interior_of_restaurant_Delhi_Rasoi.jpg?width=640',
  northIndian2:
    'https://commons.wikimedia.org/wiki/Special:FilePath/Our_private_booth_in_the_Indian_restaurant.jpg?width=640',
  northIndian3:
    'https://commons.wikimedia.org/wiki/Special:FilePath/Restaurant_interior_at_Usha_Kiran_Palace_hotel,_Gwalior.jpg?width=640',
  southIndian1:
    'https://commons.wikimedia.org/wiki/Special:FilePath/A_restaurant_in_Bangalore,_India_2011.jpg?width=640',
  streetStall1:
    'https://commons.wikimedia.org/wiki/Special:FilePath/Street_chaat_stall.jpg?width=640',
  streetStall2:
    'https://commons.wikimedia.org/wiki/Special:FilePath/Welcome_to_a_typical_chaat_stall_in_Delhi-6.jpg?width=640',
  streetStall3:
    'https://commons.wikimedia.org/wiki/Special:FilePath/Chaat_stand_in_mussoorie.jpg?width=640',
  chinese1:
    'https://commons.wikimedia.org/wiki/Special:FilePath/Interior_of_a_Chinese_restaurant_in_Kolkata.jpg?width=640',
  chinese2:
    'https://commons.wikimedia.org/wiki/Special:FilePath/Chinese_restaurant_-_China.jpg?width=640',
  chinese3:
    'https://commons.wikimedia.org/wiki/Special:FilePath/Good_Friends_Chinese_Restaurant.jpg?width=640',
  seafood1:
    'https://commons.wikimedia.org/wiki/Special:FilePath/Sandbar_restaurant_interior_01.jpg?width=640',
  seafood2:
    'https://commons.wikimedia.org/wiki/Special:FilePath/Deanie%27s_Seafood_Restaurant.jpg?width=640',
  healthyCafe1:
    'https://commons.wikimedia.org/wiki/Special:FilePath/Cafe_Interior_with_Coffee.jpg?width=640',
  healthyCafe2:
    'https://commons.wikimedia.org/wiki/Special:FilePath/Salad_Bar_in_USF%27s_Market_Cafe.jpg?width=640',
  healthyCafe3:
    'https://commons.wikimedia.org/wiki/Special:FilePath/American_Copper_Building_Juice_Bar.jpg?width=640',
  dessertShop1:
    'https://commons.wikimedia.org/wiki/Special:FilePath/Indian_sweet_shop.jpg?width=640',
  dessertShop2:
    'https://commons.wikimedia.org/wiki/Special:FilePath/Indian_Bakery.jpg?width=640',
  dessertShop3:
    'https://commons.wikimedia.org/wiki/Special:FilePath/German_Bakery_Pune.jpg?width=640',
} as const;

const CUISINE_SHOP_POOLS: Record<string, readonly string[]> = {
  biryani: [
    RESTAURANT_SHOP_PHOTOS.biryaniHouse1,
    RESTAURANT_SHOP_PHOTOS.biryaniHouse2,
    RESTAURANT_SHOP_PHOTOS.northIndian1,
  ],
  chinese: [
    RESTAURANT_SHOP_PHOTOS.chinese1,
    RESTAURANT_SHOP_PHOTOS.chinese2,
    RESTAURANT_SHOP_PHOTOS.chinese3,
  ],
  desserts: [
    RESTAURANT_SHOP_PHOTOS.dessertShop1,
    RESTAURANT_SHOP_PHOTOS.dessertShop2,
    RESTAURANT_SHOP_PHOTOS.dessertShop3,
  ],
  healthy: [
    RESTAURANT_SHOP_PHOTOS.healthyCafe1,
    RESTAURANT_SHOP_PHOTOS.healthyCafe2,
    RESTAURANT_SHOP_PHOTOS.healthyCafe3,
  ],
  'north indian': [
    RESTAURANT_SHOP_PHOTOS.northIndian1,
    RESTAURANT_SHOP_PHOTOS.northIndian2,
    RESTAURANT_SHOP_PHOTOS.northIndian3,
  ],
  seafood: [
    RESTAURANT_SHOP_PHOTOS.seafood1,
    RESTAURANT_SHOP_PHOTOS.seafood2,
    RESTAURANT_SHOP_PHOTOS.modernDining,
  ],
  'south indian': [
    RESTAURANT_SHOP_PHOTOS.southIndian1,
    RESTAURANT_SHOP_PHOTOS.modernDining,
    RESTAURANT_SHOP_PHOTOS.northIndian2,
  ],
  'street food': [
    RESTAURANT_SHOP_PHOTOS.streetStall1,
    RESTAURANT_SHOP_PHOTOS.streetStall2,
    RESTAURANT_SHOP_PHOTOS.streetStall3,
  ],
};

function stablePick(pool: readonly string[], seed: string): string {
  if (!seed) return pool[0];
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return pool[hash % pool.length];
}

function normalizeDishName(name: string): string {
  return name
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function getDishImageUrl(name: string, _id = '', cuisine = ''): string {
  const normalized = normalizeDishName(name);
  if (normalized && DISH_EXACT_IMAGES[normalized]) {
    return DISH_EXACT_IMAGES[normalized];
  }
  for (const [pattern, url] of KEYWORD_RULES) {
    if (pattern.test(normalized)) {
      return url;
    }
  }
  const cuisineKey = cuisine.trim().toLowerCase();
  if (cuisineKey && CUISINE_IMAGES[cuisineKey]) {
    return CUISINE_IMAGES[cuisineKey];
  }
  return UNSPLASH.thali;
}

export function getRestaurantImageUrl(name: string, cuisine = '', id = ''): string {
  const cuisineKey = cuisine.trim().toLowerCase();
  const seed = id || name;
  if (cuisineKey && CUISINE_SHOP_POOLS[cuisineKey]) {
    return stablePick(CUISINE_SHOP_POOLS[cuisineKey], seed);
  }
  for (const [key, pool] of Object.entries(CUISINE_SHOP_POOLS)) {
    if (cuisineKey.includes(key)) {
      return stablePick(pool, seed);
    }
  }
  return RESTAURANT_SHOP_PHOTOS.modernDining;
}

export const FALLBACK_FOOD_IMAGE_URL = UNSPLASH.thali;
export const FALLBACK_RESTAURANT_IMAGE_URL = RESTAURANT_SHOP_PHOTOS.modernDining;
