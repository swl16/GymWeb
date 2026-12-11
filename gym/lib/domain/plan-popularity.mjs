/** Highlight every tied leader, but never highlight a plan with zero paid buyers. */
export function mostPopularPlanIds(plans = []) {
  const available = plans.filter((plan) => !plan.archived);
  const count = (plan) => Math.max(0, Number(plan.buyer_count) || 0);
  const highest = Math.max(0, ...available.map(count));
  return new Set(highest > 0 ? available.filter((plan) => count(plan) === highest).map((plan) => plan.id) : []);
}
