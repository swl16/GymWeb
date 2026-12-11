'use client';
import { planBenefits } from '@/lib/domain/benefits.mjs';
import { mostPopularPlanIds } from '@/lib/domain/plan-popularity.mjs';
import { membershipPlanInUse, PLAN_IN_USE } from '@/lib/domain/membership-plan-validation.mjs';
import Button from '@/components/ui/Button';
import { useGym } from '@/features/app/GymProvider';
import { money } from '@/lib/validation.mjs';
import { ArrowRight, CheckCircle2, Pencil } from 'lucide-react';

/** MEMBERSHIP CARD UI: editable plans and purchase actions. */
export default function PlanList() {
  const { data, busy, month, filter, open, purchase, confirm, staff, plan } = useGym();
  const popularIds = mostPopularPlanIds(data.membership_plans);
  return (
    <>
      <div className="plans">
        {data.membership_plans
          .filter((p: any) => !p.archived)
          .map((p: any) => (
            <article className={'plan ' + (popularIds.has(p.id) ? 'featured' : '')} key={p.id}>
              <div className="eyebrow">
                {popularIds.has(p.id) ? 'MOST POPULAR' : 'FIND YOUR RHYTHM'}
              </div>
              <h2>{p.name}</h2>
              <div className="plan-price">
                {money(p.price)}
                <small>
                  {' '}
                  / {p.duration_months} {p.duration_months === 1 ? 'month' : 'months'}
                </small>
              </div>
              <p>Make consistency your strongest habit.</p>
              <ul>
                {Number(p.class_discount_percent) > 0 && (
                  <li>
                    <CheckCircle2 size={16} />
                    {p.class_discount_percent}% off paid classes
                  </li>
                )}
                {planBenefits(p.benefits).map((b: string) => (
                  <li key={b}>
                    <CheckCircle2 size={16} />
                    {b.trim()}
                  </li>
                ))}
              </ul>
              {staff ? (
                <div className="actions">
                  <Button className="secondary" onClick={() => open('plan', p)}>
                    <Pencil size={14} />
                    Edit
                  </Button>
                  <Button
                    className="danger-link"
                    disabled={busy || membershipPlanInUse(p.id, data.user_subscriptions)}
                    title={membershipPlanInUse(p.id, data.user_subscriptions) ? PLAN_IN_USE : 'Delete this unused plan'}
                    onClick={() =>
                      confirm(
                        'delete_plan',
                        { id: p.id },
                        'Delete this plan?',
                        'This unused plan will be removed from sale. Plans with subscriptions cannot be deleted.',
                      )
                    }
                  >
                    Delete
                  </Button>
                  {membershipPlanInUse(p.id, data.user_subscriptions) && (
                    <small>{PLAN_IN_USE}</small>
                  )}
                </div>
              ) : (
                <Button
                  className={popularIds.has(p.id) ? 'primary' : 'secondary'}
                  onClick={() => purchase('subscribe', { plan_id: p.id })}
                  disabled={busy}
                >
                  Choose {p.name}
                  <ArrowRight size={16} />
                </Button>
              )}
            </article>
          ))}
      </div>
    </>
  );
}
