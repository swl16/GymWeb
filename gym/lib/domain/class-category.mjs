/** One category vocabulary for staff forms, card badges and member filters. */
export const CLASS_CATEGORIES = ["Strength", "Yoga", "HIIT", "Other"];
export function classCategory(schedule, classTypes) {
  const category = classTypes.find(
    (type) => type.id === schedule.class_id,
  )?.category;
  return CLASS_CATEGORIES.includes(category) ? category : "Other";
}
export function categoryBadge(category) {
  return (
    {
      Strength: "STRENGTH",
      Yoga: "MIND & BODY",
      HIIT: "HIGH INTENSITY",
      Other: "OTHER",
    }[category] || "OTHER"
  );
}
