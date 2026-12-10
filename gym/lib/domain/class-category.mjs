export const CLASS_CATEGORIES = [
  'Strength',
  'Yoga',
  'HIIT',
  'Cardio',
  'Dance',
  'Mobility',
  'Other',
];

export function validClassCategory(category) {
  return CLASS_CATEGORIES.includes(category);
}
