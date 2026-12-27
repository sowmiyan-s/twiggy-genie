const ALLERGEN_LABELS: Record<string, string> = {
  peanut: 'Peanuts',
  tree_nut: 'Tree Nuts',
  shellfish: 'Shellfish',
  gluten: 'Gluten',
  dairy: 'Dairy',
  soy: 'Soy',
  sesame: 'Sesame',
};

export function formatAllergenLabel(key: string): string {
  const normalized = key.trim().toLowerCase();
  if (ALLERGEN_LABELS[normalized]) return ALLERGEN_LABELS[normalized];
  return normalized.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export function formatAllergens(keys: string[]): string {
  return keys.map(formatAllergenLabel).join(', ');
}
