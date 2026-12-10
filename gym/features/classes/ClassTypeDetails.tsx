'use client';
import ClassPicture from '@/components/ui/ClassPicture';
import ClassCard from '@/features/classes/ClassCard';
import Button from '@/components/ui/Button';
import { useGym } from '@/features/app/GymProvider';
import { money } from '@/lib/validation.mjs';
import { Users } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useRouter } from 'next/navigation';

/** Displays one class type and its upcoming sessions. */
export default function ClassTypeDetails() {
  const { data, upcoming } = useGym();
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

  const sessions = upcoming.filter((item) => item.class_id === classType.id);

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
            <h2>Upcoming {classType.name} classes</h2>
            <p>Choose a session and reserve your place.</p>
          </div>
        </div>
        {sessions.length ? (
          <div className="class-grid">{sessions.map((item) => (
            <ClassCard key={item.id} schedule={item} />
          ))}</div>
        ) : (
          <div className="empty class-type-empty">
            <p>No upcoming sessions for this class type yet.</p>
            <Button
              variant="primary"
              onClick={() => router.push('/workspace/classes')}
            >
              Explore all classes
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}
