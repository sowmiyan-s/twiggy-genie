/**
 * Accurate, reliable food and restaurant/shop image mapping for all unique dish bases
 * and cuisines in data/twiggy_genie_v1 (3,000 dishes, 120 restaurants).
 *
 * Uses direct Unsplash / Pexels CDN URLs (no rate-limited Wikimedia redirects) and
 * keeps restaurant/shop photos completely separate from food close-up photos.
 */

const FOOD_PHOTOS = {
  biryani:
    'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=640&q=80',
  biryaniAlt:
    'https://images.unsplash.com/photo-1589647363585-f4a7d3877b10?auto=format&fit=crop&w=640&q=80',
  butterChicken:
    'https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?auto=format&fit=crop&w=640&q=80',
  curryBowl:
    'https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=640&q=80',
  dalMakhani:
    'https://images.unsplash.com/photo-1789983665266-f1a6ea13b311?auto=format&fit=crop&w=640&q=80',
  paratha:
    'https://images.unsplash.com/photo-1786622495454-209ab74183c1?auto=format&fit=crop&w=640&q=80',
  paneerCurry:
    'https://images.unsplash.com/photo-1631452180519-c014fe946bc7?auto=format&fit=crop&w=640&q=80',
  paneerTikka:
    'https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?auto=format&fit=crop&w=640&q=80',
  naanCurry:
    'https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=640&q=80',
  choleBhature:
    'https://images.pexels.com/photos/30378037/pexels-photo-30378037.jpeg?auto=compress&cs=tinysrgb&w=640',
  thali:
    'https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=640&q=80',
  indianSpread:
    'https://images.unsplash.com/photo-1728910156510-77488f19b152?auto=format&fit=crop&w=640&q=80',
  chettinad:
    'https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?auto=format&fit=crop&w=640&q=80',
  dosa:
    'https://images.unsplash.com/photo-1668236543090-82eba5ee5976?auto=format&fit=crop&w=640&q=80',
  masalaDosa:
    'https://images.unsplash.com/photo-1694849789325-914b71ab4075?auto=format&fit=crop&w=640&q=80',
  idliSambar:
    'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=640&q=80',
  idliPlatter:
    'https://images.pexels.com/photos/30302061/pexels-photo-30302061.jpeg?auto=compress&cs=tinysrgb&w=640',
  meduVada:
    'https://images.unsplash.com/photo-1730191843435-073792ba22bc?auto=format&fit=crop&w=640&q=80',
  upma:
    'https://images.unsplash.com/photo-1665660710687-b44c50751054?auto=format&fit=crop&w=640&q=80',
  southIndianBreakfast:
    'https://images.unsplash.com/photo-1630383249896-424e482df921?auto=format&fit=crop&w=640&q=80',
  pavBhaji:
    'https://images.pexels.com/photos/5638535/pexels-photo-5638535.jpeg?auto=compress&cs=tinysrgb&w=640',
  paniPuri:
    'https://images.pexels.com/photos/31295240/pexels-photo-31295240.jpeg?auto=compress&cs=tinysrgb&w=640',
  samosa:
    'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=640&q=80',
  friedRice:
    'https://images.unsplash.com/photo-1603133872878-684f208fb84b?auto=format&fit=crop&w=640&q=80',
  noodles:
    'https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=640&q=80',
  momos:
    'https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&w=640&q=80',
  tandoori:
    'https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?auto=format&fit=crop&w=640&q=80',
  prawnCurry:
    'https://images.unsplash.com/photo-1565680018434-b513d5e5fd47?auto=format&fit=crop&w=640&q=80',
  fishFry:
    'https://images.unsplash.com/photo-1758705206993-f141bbe56193?auto=format&fit=crop&w=640&q=80',
  crabMasala:
    'https://images.unsplash.com/photo-1633960413087-2757b95580ee?auto=format&fit=crop&w=640&q=80',
  healthySalad:
    'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=640&q=80',
  grilledChickenBowl:
    'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=640&q=80',
  gulabJamun:
    'https://images.unsplash.com/photo-1666190092159-3171cf0fbb12?auto=format&fit=crop&w=640&q=80',
  rasmalai:
    'https://images.unsplash.com/photo-1694402594431-23c594be1745?auto=format&fit=crop&w=640&q=80',
  brownie:
    'https://images.unsplash.com/photo-1461009312844-e80697a81cc7?auto=format&fit=crop&w=640&q=80',
  cakeDessert:
    'https://images.unsplash.com/photo-1551024601-bec78aea704b?auto=format&fit=crop&w=640&q=80',
  iceCream:
    'https://images.unsplash.com/photo-1563805042-7684c019e1cb?auto=format&fit=crop&w=640&q=80',
  indianDessert:
    'https://images.unsplash.com/photo-1593701461250-d7b22dfd3a77?auto=format&fit=crop&w=640&q=80',
} as const;

const DISH_EXACT_IMAGES: Record<string, string> = {
  // Biryani
  'hyderabadi chicken biryani': FOOD_PHOTOS.biryani,
  'mutton biryani': FOOD_PHOTOS.biryaniAlt,
  'egg biryani': FOOD_PHOTOS.biryani,
  'paneer biryani': FOOD_PHOTOS.biryaniAlt,
  'veg dum biryani': FOOD_PHOTOS.biryani,

  // North Indian
  'aloo paratha': FOOD_PHOTOS.paratha,
  'butter chicken': FOOD_PHOTOS.butterChicken,
  'chole bhature': FOOD_PHOTOS.choleBhature,
  'dal makhani': FOOD_PHOTOS.dalMakhani,
  'jeera rice': FOOD_PHOTOS.indianSpread,
  'kadai paneer': FOOD_PHOTOS.paneerCurry,
  'paneer butter masala': FOOD_PHOTOS.naanCurry,
  'rogan josh': FOOD_PHOTOS.curryBowl,
  'veg thali': FOOD_PHOTOS.thali,

  // South Indian
  'chettinad chicken': FOOD_PHOTOS.chettinad,
  'idli sambar': FOOD_PHOTOS.idliSambar,
  'lemon rice': FOOD_PHOTOS.southIndianBreakfast,
  'masala dosa': FOOD_PHOTOS.dosa,
  'mysore masala dosa': FOOD_PHOTOS.masalaDosa,
  'medu vada': FOOD_PHOTOS.meduVada,
  'rava upma': FOOD_PHOTOS.upma,

  // Street Food
  'bhel puri': FOOD_PHOTOS.paniPuri,
  'chicken kathi roll': FOOD_PHOTOS.tandoori,
  dabeli: FOOD_PHOTOS.samosa,
  'pani puri': FOOD_PHOTOS.paniPuri,
  'pav bhaji': FOOD_PHOTOS.pavBhaji,
  'vada pav': FOOD_PHOTOS.samosa,

  // Chinese
  'chilli paneer': FOOD_PHOTOS.paneerTikka,
  'egg fried rice': FOOD_PHOTOS.friedRice,
  'kung pao chicken': FOOD_PHOTOS.chettinad,
  'schezwan fried rice': FOOD_PHOTOS.friedRice,
  'veg hakka noodles': FOOD_PHOTOS.noodles,
  'veg manchurian': FOOD_PHOTOS.momos,

  // Seafood
  'crab masala': FOOD_PHOTOS.crabMasala,
  'fish fry': FOOD_PHOTOS.fishFry,
  'prawn curry': FOOD_PHOTOS.prawnCurry,

  // Healthy
  'grilled chicken bowl': FOOD_PHOTOS.grilledChickenBowl,
  'millet khichdi': FOOD_PHOTOS.upma,
  'paneer tikka salad': FOOD_PHOTOS.paneerTikka,
  'quinoa salad': FOOD_PHOTOS.healthySalad,
  'sprouts chaat': FOOD_PHOTOS.healthySalad,

  // Desserts
  'chocolate brownie': FOOD_PHOTOS.brownie,
  'fruit custard': FOOD_PHOTOS.iceCream,
  'gulab jamun': FOOD_PHOTOS.gulabJamun,
  'peanut chikki': FOOD_PHOTOS.indianDessert,
  rasmalai: FOOD_PHOTOS.rasmalai,
};

const CUISINE_IMAGES: Record<string, string> = {
  biryani: FOOD_PHOTOS.biryani,
  chinese: FOOD_PHOTOS.noodles,
  desserts: FOOD_PHOTOS.gulabJamun,
  healthy: FOOD_PHOTOS.healthySalad,
  'north indian': FOOD_PHOTOS.butterChicken,
  seafood: FOOD_PHOTOS.prawnCurry,
  'south indian': FOOD_PHOTOS.dosa,
  'street food': FOOD_PHOTOS.pavBhaji,
};

const KEYWORD_RULES: Array<[RegExp, string]> = [
  [/biryani|pulao|dum/i, FOOD_PHOTOS.biryani],
  [/mysore/i, FOOD_PHOTOS.masalaDosa],
  [/dosa|uttapam|appam|pesarattu/i, FOOD_PHOTOS.dosa],
  [/idli/i, FOOD_PHOTOS.idliPlatter],
  [/sambar/i, FOOD_PHOTOS.idliSambar],
  [/vada\s*pav/i, FOOD_PHOTOS.samosa],
  [/vada|pongal/i, FOOD_PHOTOS.meduVada],
  [/upma/i, FOOD_PHOTOS.upma],
  [/pav\s*bhaji/i, FOOD_PHOTOS.pavBhaji],
  [/pani\s*puri|golgappa|bhel/i, FOOD_PHOTOS.paniPuri],
  [/dabeli|samosa|pakora/i, FOOD_PHOTOS.samosa],
  [/roll|kathi|tandoor|kebab/i, FOOD_PHOTOS.tandoori],
  [/chaat/i, FOOD_PHOTOS.healthySalad],
  [/chole|bhature/i, FOOD_PHOTOS.choleBhature],
  [/dal\s*makhani|\bdal\b/i, FOOD_PHOTOS.dalMakhani],
  [/paratha|roti|naan|kulcha/i, FOOD_PHOTOS.paratha],
  [/rogan\s*josh|mutton|curry|masala|gravy/i, FOOD_PHOTOS.curryBowl],
  [/kadai\s*paneer|paneer\s*butter/i, FOOD_PHOTOS.paneerCurry],
  [/paneer|tikka/i, FOOD_PHOTOS.paneerTikka],
  [/butter\s*chicken|makhani/i, FOOD_PHOTOS.butterChicken],
  [/chettinad/i, FOOD_PHOTOS.chettinad],
  [/crab/i, FOOD_PHOTOS.crabMasala],
  [/prawn|shrimp/i, FOOD_PHOTOS.prawnCurry],
  [/fish/i, FOOD_PHOTOS.fishFry],
  [/noodle|hakka|chowmein/i, FOOD_PHOTOS.noodles],
  [/fried\s*rice|schezwan/i, FOOD_PHOTOS.friedRice],
  [/momo|dumpling|manchurian/i, FOOD_PHOTOS.momos],
  [/jeera\s*rice|lemon\s*rice|chitranna/i, FOOD_PHOTOS.southIndianBreakfast],
  [/khichdi/i, FOOD_PHOTOS.upma],
  [/quinoa|salad/i, FOOD_PHOTOS.healthySalad],
  [/grilled\s*chicken|bowl/i, FOOD_PHOTOS.grilledChickenBowl],
  [/brownie|chocolate/i, FOOD_PHOTOS.brownie],
  [/gulab|jamun/i, FOOD_PHOTOS.gulabJamun],
  [/rasmalai|ras\s*malai/i, FOOD_PHOTOS.rasmalai],
  [/chikki|peanut/i, FOOD_PHOTOS.indianDessert],
  [/ice\s*cream|kulfi|custard/i, FOOD_PHOTOS.iceCream],
  [/cake|pastry|dessert/i, FOOD_PHOTOS.cakeDessert],
  [/thali|meal|combo/i, FOOD_PHOTOS.thali],
];

export const ALL_FOOD_IMAGE_URLS = Object.values(DISH_EXACT_IMAGES);

/**
 * Distinct restaurant, cafe, bistro, bakery, and dining-room photos for shop cards
 * and headers (16:9 landscape-cropped Unsplash CDN URLs, separate from food close-ups).
 */
const RESTAURANT_SHOP_PHOTOS = {
  warmDining:
    'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=640&h=360&q=80',
  cozyBistro:
    'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=640&h=360&q=80',
  fineDining:
    'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=640&h=360&q=80',
  coffeeSetup:
    'https://images.unsplash.com/photo-1445116572660-236099ec97a0?auto=format&fit=crop&w=640&h=360&q=80',
  cafeCounter:
    'https://images.unsplash.com/photo-1559925393-8be0ec4767c8?auto=format&fit=crop&w=640&h=360&q=80',
  bakeryExterior:
    'https://images.unsplash.com/photo-1679521968601-3871c53f29fb?auto=format&fit=crop&w=640&h=360&q=80',
  modernCafe:
    'https://images.unsplash.com/photo-1537047902294-62a40c20a6ae?auto=format&fit=crop&w=640&h=360&q=80',
  eveningBar:
    'https://images.unsplash.com/photo-1514933651103-005eec06c04b?auto=format&fit=crop&w=640&h=360&q=80',
  upscaleRoom:
    'https://images.unsplash.com/photo-1559339352-11d035aa65de?auto=format&fit=crop&w=640&h=360&q=80',
  bistroHall:
    'https://images.unsplash.com/photo-1590846406792-0adc7f938f1d?auto=format&fit=crop&w=640&h=360&q=80',
  artisanBakery:
    'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=640&h=360&q=80',
  cafeInside:
    'https://images.unsplash.com/photo-1521017432531-fbd92d768814?auto=format&fit=crop&w=640&h=360&q=80',
} as const;

const ALL_RESTAURANT_SHOP_LIST: readonly string[] = Object.values(RESTAURANT_SHOP_PHOTOS);

const CUISINE_SHOP_POOLS: Record<string, readonly string[]> = {
  biryani: [
    RESTAURANT_SHOP_PHOTOS.warmDining,
    RESTAURANT_SHOP_PHOTOS.bistroHall,
    RESTAURANT_SHOP_PHOTOS.eveningBar,
    RESTAURANT_SHOP_PHOTOS.upscaleRoom,
    RESTAURANT_SHOP_PHOTOS.fineDining,
    RESTAURANT_SHOP_PHOTOS.cozyBistro,
  ],
  chinese: [
    RESTAURANT_SHOP_PHOTOS.eveningBar,
    RESTAURANT_SHOP_PHOTOS.modernCafe,
    RESTAURANT_SHOP_PHOTOS.cozyBistro,
    RESTAURANT_SHOP_PHOTOS.upscaleRoom,
    RESTAURANT_SHOP_PHOTOS.warmDining,
    RESTAURANT_SHOP_PHOTOS.bistroHall,
  ],
  desserts: [
    RESTAURANT_SHOP_PHOTOS.bakeryExterior,
    RESTAURANT_SHOP_PHOTOS.artisanBakery,
    RESTAURANT_SHOP_PHOTOS.cafeCounter,
    RESTAURANT_SHOP_PHOTOS.coffeeSetup,
    RESTAURANT_SHOP_PHOTOS.cafeInside,
    RESTAURANT_SHOP_PHOTOS.modernCafe,
  ],
  healthy: [
    RESTAURANT_SHOP_PHOTOS.cafeInside,
    RESTAURANT_SHOP_PHOTOS.coffeeSetup,
    RESTAURANT_SHOP_PHOTOS.cafeCounter,
    RESTAURANT_SHOP_PHOTOS.modernCafe,
    RESTAURANT_SHOP_PHOTOS.artisanBakery,
    RESTAURANT_SHOP_PHOTOS.cozyBistro,
  ],
  'north indian': [
    RESTAURANT_SHOP_PHOTOS.upscaleRoom,
    RESTAURANT_SHOP_PHOTOS.warmDining,
    RESTAURANT_SHOP_PHOTOS.fineDining,
    RESTAURANT_SHOP_PHOTOS.bistroHall,
    RESTAURANT_SHOP_PHOTOS.eveningBar,
    RESTAURANT_SHOP_PHOTOS.cozyBistro,
  ],
  seafood: [
    RESTAURANT_SHOP_PHOTOS.fineDining,
    RESTAURANT_SHOP_PHOTOS.modernCafe,
    RESTAURANT_SHOP_PHOTOS.upscaleRoom,
    RESTAURANT_SHOP_PHOTOS.warmDining,
    RESTAURANT_SHOP_PHOTOS.bistroHall,
    RESTAURANT_SHOP_PHOTOS.eveningBar,
  ],
  'south indian': [
    RESTAURANT_SHOP_PHOTOS.cafeCounter,
    RESTAURANT_SHOP_PHOTOS.cozyBistro,
    RESTAURANT_SHOP_PHOTOS.warmDining,
    RESTAURANT_SHOP_PHOTOS.cafeInside,
    RESTAURANT_SHOP_PHOTOS.bistroHall,
    RESTAURANT_SHOP_PHOTOS.modernCafe,
  ],
  'street food': [
    RESTAURANT_SHOP_PHOTOS.cozyBistro,
    RESTAURANT_SHOP_PHOTOS.cafeCounter,
    RESTAURANT_SHOP_PHOTOS.bakeryExterior,
    RESTAURANT_SHOP_PHOTOS.modernCafe,
    RESTAURANT_SHOP_PHOTOS.coffeeSetup,
    RESTAURANT_SHOP_PHOTOS.bistroHall,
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
  return FOOD_PHOTOS.thali;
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
  return stablePick(ALL_RESTAURANT_SHOP_LIST, seed);
}

export const FALLBACK_FOOD_IMAGE_URL = FOOD_PHOTOS.thali;
export const FALLBACK_RESTAURANT_IMAGE_URL = RESTAURANT_SHOP_PHOTOS.warmDining;
