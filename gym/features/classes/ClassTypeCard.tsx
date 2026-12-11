'use client';
import ClassPicture from '@/components/ui/ClassPicture';
import { money } from '@/lib/validation.mjs';
import { formUrl } from '@/lib/navigation/routes.mjs';
import { ArrowUpRight, Users } from 'lucide-react';
import type { ClassType } from '@/lib/domain/models';
import Link from 'next/link';

/** A clickable class type card that leads to its upcoming sessions. */
export default function ClassTypeCard({ classType }: { classType: ClassType }) {
  const detailsUrl = formUrl('class-type-details', { id: classType.id });

  return (
    <article className="class-type-card">
      {detailsUrl && (
        <Link
          className="class-type-card-link"
          href={detailsUrl}
          aria-label={'View ' + classType.name + ' details'}
        />
      )}
      <div className="class-type-card-picture">
        <ClassPicture name={classType.name} imagePath={classType.image_path} />
      </div>
      <div className="class-type-card-body">
        <span>{(classType.category || 'Other').toUpperCase()}</span>
        <h3>{classType.name}</h3>
        <p>{classType.description || 'Explore upcoming sessions for this class.'}</p>
        <div className="class-type-card-meta">
          <span>
            <Users size={14} />
            Up to {classType.default_capacity}
          </span>
          <strong>{money(classType.fee)}</strong>
          <ArrowUpRight size={17} />
        </div>
      </div>
    </article>
  );
}
