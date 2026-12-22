const FOOD_IMAGES = {
  biryani:
    'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=640&q=80',
  curryBowl:
    'https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=640&q=80',
  butterChicken:
    'https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?auto=format&fit=crop&w=640&q=80',
  dosa:
    'https://images.unsplash.com/photo-1668236543090-82eba5ee5976?auto=format&fit=crop&w=640&q=80',
  paneerTikka:
    'https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?auto=format&fit=crop&w=640&q=80',
  samosa:
    'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=640&q=80',
  idliSambar:
    'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=640&q=80',
  thali:
    'https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=640&q=80',
  naanCurry:
    'https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=640&q=80',
  tandoori:
    'https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?auto=format&fit=crop&w=640&q=80',
  noodles:
    'https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=640&q=80',
  friedRice:
    'https://images.unsplash.com/photo-1603133872878-684f208fb84b?auto=format&fit=crop&w=640&q=80',
  momos:
    'https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&w=640&q=80',
  pizza:
    'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=640&q=80',
  burger:
    'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=640&q=80',
  cakeDessert:
    'https://images.unsplash.com/photo-1551024601-bec78aea704b?auto=format&fit=crop&w=640&q=80',
  iceCream:
    'https://images.unsplash.com/photo-1563805042-7684c019e1cb?auto=format&fit=crop&w=640&q=80',
  sweetTreat:
    'https://images.unsplash.com/photo-1558961363-fa8fdf82db35?auto=format&fit=crop&w=640&q=80',
} as const;

export const ALL_FOOD_IMAGE_URLS = Object.values(FOOD_IMAGES);

function hashString(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

const KEYWORD_RULES: Array<[RegExp, string[]]> = [
  [/biryani|pulao|dum/i, [FOOD_IMAGES.biryani, FOOD_IMAGES.friedRice]],
  [/dosa|uttapam|appam|pesarattu/i, [FOOD_IMAGES.dosa, FOOD_IMAGES.idliSambar]],
  [/idli|vada|pongal|sambar|upma/i, [FOOD_IMAGES.idliSambar, FOOD_IMAGES.dosa]],
  [/paneer|tikka|kadai|palak|malai/i, [FOOD_IMAGES.paneerTikka, FOOD_IMAGES.naanCurry]],
  [/butter\s*chicken|makhani|rogan|korma|nihari/i, [FOOD_IMAGES.butterChicken, FOOD_IMAGES.curryBowl]],
  [/tandoor|kebab|kebabs|skewers|grill/i, [FOOD_IMAGES.tandoori, FOOD_IMAGES.paneerTikka]],
  [/naan|roti|paratha|kulcha|chole|bhature|dal/i, [FOOD_IMAGES.naanCurry, FOOD_IMAGES.thali]],
  [/thali|meal|combo|platter/i, [FOOD_IMAGES.thali, FOOD_IMAGES.curryBowl]],
  [/samosa|chaat|pakora|bhel|pani\s*puri|pav|roll|kathi/i, [FOOD_IMAGES.samosa, FOOD_IMAGES.momos]],
  [/noodle|chowmein|hakka|ramen|lo\s*mein/i, [FOOD_IMAGES.noodles, FOOD_IMAGES.friedRice]],
  [/fried\s*rice|manchurian|schezwan|chilli|chinese|asian/i, [FOOD_IMAGES.friedRice, FOOD_IMAGES.noodles]],
  [/momo|dumpling|dim\s*sum|gyoza/i, [FOOD_IMAGES.momos, FOOD_IMAGES.samosa]],
  [/pizza|margherita|pepperoni|flatbread/i, [FOOD_IMAGES.pizza]],
  [/burger|sandwich|wrap|slider|fries/i, [FOOD_IMAGES.burger]],
  [/ice\s*cream|kulfi|gelato|sundae|shake|brownie/i, [FOOD_IMAGES.iceCream, FOOD_IMAGES.cakeDessert]],
  [/cake|pastry|waffle|pancake|donut|tart|dessert|mousse/i, [FOOD_IMAGES.cakeDessert, FOOD_IMAGES.iceCream]],
  [/gulab|jamun|halwa|ladoo|barfi|jalebi|sweet|payasam|rasmalai|cookie/i, [FOOD_IMAGES.sweetTreat, FOOD_IMAGES.cakeDessert]],
  [/curry|masala|gravy|fry|roast|chicken|mutton|fish|prawn/i, [FOOD_IMAGES.curryBowl, FOOD_IMAGES.butterChicken]],
];

export function getDishImageUrl(name: string, id = '', cuisine = ''): string {
  const haystack = `${name} ${cuisine}`;
  const seed = hashString(`${id}:${name}`);
  for (const [pattern, candidates] of KEYWORD_RULES) {
    if (pattern.test(haystack)) {
      return candidates[seed % candidates.length];
    }
  }
  return ALL_FOOD_IMAGE_URLS[seed % ALL_FOOD_IMAGE_URLS.length];
}

export function getRestaurantImageUrl(name: string, cuisine = '', id = ''): string {
  return getDishImageUrl(cuisine, id, name);
}

export const FALLBACK_FOOD_IMAGE_URL = FOOD_IMAGES.thali;
