'use client';
import ClassPicture from '@/components/ui/ClassPicture';
import Button from '@/components/ui/Button';
import { useGym } from '@/features/app/GymProvider';
import { date, time } from '@/lib/domain/format';
import { money } from '@/lib/validation.mjs';
import { CalendarDays, Clock, Users } from 'lucide-react';
import { useSearchParams } from 'next/navigation';

/** READ-ONLY CLASS DETAILS: the selected schedule is restored from the URL ID. */
export default function ClassDetails() {
  const { data, busy, open, purchase, bookings } = useGym();
  const query = useSearchParams();
  const schedule = data.class_schedules.find(
    (item) =>
      item.id === query.get('id') &&
      item.status === 'Active' &&
      new Date(item.starts_at) > new Date() &&
      new Date(item.starts_at) <=
        new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  );
  if (!schedule)
    return (
      <section className="panel access-message">
        <h1>Class unavailable</h1>
        <p>This class schedule could not be found.</p>
      </section>
    );
  const classType = data.class_types.find(
    (item) => item.id === schedule.class_id,
  );
  const booking = bookings.find(
    (item) =>
      item.schedule_id === schedule.id &&
      ['Booked', 'Pending'].includes(item.status),
  );
  const cashPending = booking
    ? data.payments.some(
        (payment) =>
          payment.booking_id === booking.id &&
          payment.status === 'Pending' &&
          payment.method === 'Cash',
      )
    : false;
  const reserved = Number(
    data.class_availability?.find(
      (item) => item.schedule_id === schedule.id,
    )?.reserved ??
      data.class_bookings.filter(
        (item) =>
          item.schedule_id === schedule.id &&
          ['Booked', 'Pending'].includes(item.status),
      ).length,
  );
  const durationMinutes = Math.round(
    (new Date(schedule.ends_at).getTime() -
      new Date(schedule.starts_at).getTime()) /
      60000,
  );

  return (
    <div className="class-details">
      <div className="class-details-picture">
        <ClassPicture
          name={schedule.name}
          imagePath={classType?.image_path}
        />
      </div>
      <div className="class-details-content">
        <p className="class-details-label">CLASS DETAILS</p>
        <h1>{schedule.name}</h1>
        <p className="class-details-trainer">with {schedule.trainer}</p>
        {schedule.description && (
          <p className="class-details-description">{schedule.description}</p>
        )}
        <div className="class-details-meta">
          <span>
            <CalendarDays size={18} />
            {date(schedule.starts_at)}
          </span>
          <span>
            <Clock size={18} />
            {time(schedule.starts_at)} – {time(schedule.ends_at)}
          </span>
          <span>
            <Clock size={18} />
            {durationMinutes} minutes
          </span>
          <span>
            <Users size={18} />
            {Math.max(0, schedule.capacity - reserved)} spots left
          </span>
        </div>
        <dl className="class-details-list">
          <div>
            <dt>Room</dt>
            <dd>{schedule.room}</dd>
          </div>
          <div>
            <dt>Capacity</dt>
            <dd>{schedule.capacity} people</dd>
          </div>
          <div>
            <dt>Fee</dt>
            <dd>{money(schedule.fee)}</dd>
          </div>
          <div>
            <dt>Status</dt>
            <dd>{schedule.status}</dd>
          </div>
        </dl>
        <Button
          variant="primary"
          disabled={
            busy ||
            booking?.status === 'Booked' ||
            cashPending ||
            (!booking && reserved >= schedule.capacity)
          }
          onClick={() =>
            booking
              ? open('purchase-review', {
                  payment_type: 'Class',
                  target_id: booking.id,
                })
              : purchase('book', { schedule_id: schedule.id })
          }
        >
          {booking?.status === 'Booked'
            ? 'Booked'
            : cashPending
              ? 'Awaiting verification'
            : booking
              ? 'Complete payment'
              : reserved >= schedule.capacity
                ? 'Class full'
                : 'Book class'}
        </Button>
      </div>
    </div>
  );
}
