export const DUPLICATE_PLAN_NAME =
  'A membership plan with this name already exists. Please choose another name.';
export const PLAN_IN_USE =
  'This membership plan cannot be deleted because a member has subscribed to it.';

/** Match the database's case-insensitive, whitespace-normalized unique name. */
export function normalizedPlanName(value) {
  return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').toLowerCase() : '';
}

/** Exclude the current record so an unchanged name can be saved while editing. */
/** @returns {Record<string, string>} */
export function validateMembershipPlan(input, plans = []) {
  const errors = {};
  const name = normalizedPlanName(input?.name);
  if (!name) errors.name = 'Enter a membership plan name.';
  else if (input.name.trim().length > 100)
    errors.name = 'Plan name must be 100 characters or fewer.';
  else if (plans.some((plan) => plan.id !== input.id && normalizedPlanName(plan.name) === name))
    errors.name = DUPLICATE_PLAN_NAME;
  return errors;
}

/** Keep all subscription history, including expired and pending subscriptions. */
export function membershipPlanInUse(planId, subscriptions = []) {
  return subscriptions.some((subscription) => subscription.plan_id === planId);
}
