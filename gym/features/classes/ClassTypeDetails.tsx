'use client';
import ClassPicture from '@/components/ui/ClassPicture';
import ClassCard from '@/features/classes/ClassCard';
import Button from '@/components/ui/Button';
import Badge from '@/components/ui/Badge';
import { table } from '@/components/ui/DataTable';
import { useGym } from '@/features/app/GymProvider';
import { date, time } from '@/lib/domain/format';
import { money } from '@/lib/validation.mjs';
import { Users } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useRouter } from 'next/navigation';

/** Displays one class type and its upcoming sessions. */
export default function ClassTypeDetails() {
  const { data, upcoming, staff, open } = useGym();
  const query = useSearchParams();
  const router = useRouter();
  const classType = data.class_types.find(
    (item) => item.id === query.get('id') && !item.archived,
  );

  if (!classType)
    return (
      <section className="panel access-message">
        <h1>Class type unavailable</h1>
        <p>This class type could not be found.</p>
      </section>
    );

  const sessions = data.class_schedules
    .filter((item) => item.class_id === classType.id)
    .sort(
      (a, b) =>
        Date.parse(a.starts_at) - Date.parse(b.starts_at) ||
        a.id.localeCompare(b.id),
    );
  const visibleSessions = staff
    ? sessions
    : sessions.filter((item) => upcoming.some((upcomingItem) => upcomingItem.id === item.id));

  return (
    <div className="class-type-details">
      <section className="class-type-hero">
        <div className="class-type-hero-picture">
          <ClassPicture name={classType.name} imagePath={classType.image_path} />
        </div>
        <div className="class-type-hero-content">
          <p className="class-details-label">CLASS TYPE</p>
          <h1>{classType.name}</h1>
          <p>
            {classType.description ||
              'View the upcoming sessions available for this class type.'}
          </p>
          <div className="class-type-hero-meta">
            <span>
              <Users size={18} />
              Up to {classType.default_capacity} people
            </span>
            <strong>From {money(classType.fee)}</strong>
          </div>
        </div>
      </section>

      <section>
        <div className="section-heading">
          <div>
            <h2>{staff ? 'All' : 'Upcoming'} {classType.name} classes</h2>
            <p>
              {staff
                ? 'Review every schedule for this class type.'
                : 'Choose a session and reserve your place.'}
            </p>
          </div>
          {staff && (
            <Button
              variant="primary"
              onClick={() => open('class', { class_id: classType.id })}
            >
              Add schedule
            </Button>
          )}
        </div>
        {visibleSessions.length ? (
          staff ? (
            table(
              ['Schedule', 'Date', 'Time', 'Trainer', 'Room', 'Status', 'Action'],
              visibleSessions.map((item) => [
                item.name,
                date(item.starts_at),
                `${time(item.starts_at)} – ${time(item.ends_at)}`,
                item.trainer,
                item.room,
                <Badge status={item.status} />,
                <Button
                  variant="text"
                  onClick={() => open('class', item)}
                >
                  Edit
                </Button>,
              ]),
              'No schedules for this class type yet.',
            )
          ) : (
            <div className="class-grid">
              {visibleSessions.map((item) => (
                <ClassCard key={item.id} schedule={item} />
              ))}
            </div>
          )
        ) : (
          <div className="empty class-type-empty">
            <p>
              {staff
                ? 'No schedules for this class type yet.'
                : 'No upcoming sessions for this class type yet.'}
            </p>
            <Button
              variant="primary"
              onClick={() => router.push('/workspace/classes')}
            >
              {staff ? 'Back to classes' : 'Explore all classes'}
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}
