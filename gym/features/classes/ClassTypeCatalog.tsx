'use client';
import Button from '@/components/ui/Button';
import ClassTypeCard from '@/features/classes/ClassTypeCard';
import { useGym } from '@/features/app/GymProvider';
import { CLASS_CATEGORIES } from '@/lib/domain/class-category.mjs';
import { useMemo, useState } from 'react';

/** Searchable and filterable catalog of every active class type. */
export default function ClassTypeCatalog() {
  const { data } = useGym();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All categories');
  const classTypes = data.class_types.filter((type) => !type.archived);
  const filters = [
    'All categories',
    ...CLASS_CATEGORIES.filter((category) =>
      classTypes.some((type) => type.category === category),
    ),
  ];
  const visibleTypes = useMemo(() => {
    const term = search.trim().toLowerCase();
    return classTypes.filter(
      (type) =>
        (filter === 'All categories' || type.category === filter) &&
        (type.name + ' ' + type.description).toLowerCase().includes(term),
    );
  }, [classTypes, filter, search]);

  return (
    <section className="class-type-catalog">
      <div className="class-type-catalog-tools">
        <div className="tabs" aria-label="Filter class types">
          {filters.map((name) => (
            <Button
              key={name}
              className={filter === name ? 'selected' : ''}
              onClick={() => setFilter(name)}
            >
              {name}
            </Button>
          ))}
        </div>
        <input
          className="search"
          placeholder="Search class types…"
          aria-label="Search class types"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>
      {visibleTypes.length ? (
        <div className="class-type-grid">
          {visibleTypes.map((classType) => (
            <ClassTypeCard key={classType.id} classType={classType} />
          ))}
        </div>
      ) : (
        <div className="empty">No class types match your search.</div>
      )}
    </section>
  );
}
