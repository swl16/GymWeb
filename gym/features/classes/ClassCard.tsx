'use client';
import ClassPicture from '@/components/ui/ClassPicture';
import Button from '@/components/ui/Button';
import { useGym } from '@/features/app/GymProvider';
import { date, time } from '@/lib/domain/format';
import { formUrl } from '@/lib/navigation/routes.mjs';
import { money } from '@/lib/validation.mjs';
import { ArrowUpRight, CalendarDays, Clock, Users } from 'lucide-react';
import Link from 'next/link';

/** CLASS CARD UI: photo, schedule, availability and booking action. */
export default function ClassCard({ schedule: c }: { schedule: any }) {
  const { data, busy, open, purchase, trainer, bookings } = useGym();
  const detailsUrl = formUrl('class-details', { id: c.id });
  const b = bookings.find(
      (b: any) =>
        b.schedule_id === c.id && ["Booked", "Pending"].includes(b.status),
    ),
    cashPending = b
      ? data.payments.some(
          (payment: any) =>
            payment.booking_id === b.id &&
            payment.status === 'Pending' &&
            payment.method === 'Cash',
        )
      : false,
    filled = Number(
      data.class_availability?.find((a: any) => a.schedule_id === c.id)
        ?.reserved ??
        data.class_bookings.filter(
          (b: any) =>
            b.schedule_id === c.id && ["Booked", "Pending"].includes(b.status),
        ).length,
    );
  const durationMinutes = Math.round(
    (new Date(c.ends_at).getTime() - new Date(c.starts_at).getTime()) / 60000,
  );
  return (
    <article className="class-card" key={c.id}>
      {detailsUrl && (
        <Link
          className="class-card-link"
          href={detailsUrl}
          aria-label={'View details for ' + c.name}
        />
      )}
      <div className="class-photo">
        <ClassPicture
          name={c.name}
          imagePath={
            data.class_types.find((t) => t.id === c.class_id)?.image_path
          }
        />
        <span className="photo-tag">
          {data.class_types.find((type) => type.id === c.class_id)?.name ||
            'Class'}
        </span>
        <span className="photo-price">{money(c.fee)}</span>
      </div>
      <div className="class-body">
        <div className="class-date">
          <CalendarDays size={13} />
          {date(c.starts_at, {
            weekday: "short",
            day: "numeric",
            month: "short",
          })}
          <span>•</span>
          {time(c.starts_at)}
          <span>•</span>
          <Clock size={13} />
          {durationMinutes} min
        </div>
        <h3>{c.name}</h3>
        <p>with {c.trainer}</p>
        <div className="class-bottom">
          <span>
            <Users size={14} />
            {Math.max(0, c.capacity - filled)} spots left
          </span>
          <Button
            disabled={
              busy ||
              b?.status === 'Booked' ||
              cashPending ||
              (!b && filled >= c.capacity)
            }
            className={b?.status === 'Booked' ? 'text-button muted' : 'text-button'}
            onClick={(event) => {
              event.stopPropagation();
              if (b) {
                open("purchase-review", {
                  payment_type: "Class",
                  target_id: b.id,
                });
              } else {
                purchase("book", { schedule_id: c.id });
              }
            }}
          >
            {b?.status === "Booked"
              ? "Booked"
              : cashPending
                ? "Awaiting verification"
                : b
                  ? "Complete payment"
                : filled >= c.capacity
                  ? "Full"
                  : "Book class"}
            {!b && <ArrowUpRight size={15} />}
          </Button>
        </div>
      </div>
    </article>
  );
}
