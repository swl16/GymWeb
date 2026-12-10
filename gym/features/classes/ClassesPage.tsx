'use client';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import { table } from '@/components/ui/DataTable';
import { useGym } from '@/features/app/GymProvider';
import ClassCard from '@/features/classes/ClassCard';
import ClassTypeCard from '@/features/classes/ClassTypeCard';
import { date, time } from '@/lib/domain/format';
import { money } from '@/lib/validation.mjs';
import { Pencil, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import ClassTypesPanel from './ClassTypesPanel';
/** ClassesPage UI: one screen per file; shared state is accessed through useGym. */
export default function ClassesPage() {
  const {
    data,
    search,
    setSearch,
    open,
    confirm,
    staff,
    trainer,
    bookings,
    upcoming,
    trainerClasses,
  } = useGym();
  const [classDate, setClassDate] = useState('');
  const weekDates = useMemo(() => {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kuala_Lumpur',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date();
      date.setDate(date.getDate() + index);
      return {
        value: formatter.format(date),
        label: new Intl.DateTimeFormat('en-MY', {
          timeZone: 'Asia/Kuala_Lumpur',
          weekday: 'short',
          day: 'numeric',
          month: 'short',
        }).format(date),
      };
    });
  }, []);
  const malaysiaDate = (value: string) =>
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kuala_Lumpur',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(value));
  const classCard = (c: any) => <ClassCard key={c.id} schedule={c} />;
  const classTypes = data.class_types.filter((type) => !type.archived);
  return (
    <>
      {staff && <ClassTypesPanel />}
      {trainer ? (
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>My Class Schedule</h2>
              <p>
                The class assigned to you. Sessions are ordered by date and start time (Malaysia time).
                Please record your check-in and check-out on the Attendance page.
              </p>
            </div>
          </div>
          {table(
            ["Class", "Date", "Time", "Room", "Status", "My attendance"],
            trainerClasses.map((c: any) => [
              c.name,
              date(c.starts_at),
              time(c.starts_at) + " – " + time(c.ends_at),
              c.room,
              <Badge status={c.status} />,
              <Badge
                status={
                  data.trainer_attendance?.find((a) => a.schedule_id === c.id)
                    ?.check_out
                    ? "Checked out"
                    : data.trainer_attendance?.some(
                          (a) => a.schedule_id === c.id,
                        )
                      ? "Checked in"
                      : "Not checked in"
                }
              />,
            ]),
            "No sessions assigned yet.",
          )}
        </section>
      ) : staff ? (
        <section className="panel">
          {table(
            [
              "Class / room",
              "Schedule",
              "Trainer",
              "Fee",
              "Capacity",
              "Status",
              "Actions",
            ],
            data.class_schedules
              .filter((c: any) =>
                c.name.toLowerCase().includes(search.toLowerCase()),
              )
              .sort(
                (a: any, b: any) =>
                  +new Date(a.starts_at) - +new Date(b.starts_at),
              )
              .map((c: any) => [
                <>
                  <b>{c.name}</b>
                  <small>{c.room}</small>
                </>,
                <>
                  {date(c.starts_at)}
                  <small>
                    {time(c.starts_at)} – {time(c.ends_at)}
                  </small>
                </>,
                c.trainer,
                money(c.fee),
                c.capacity,
                <Badge status={c.status} />,
                <div className="actions">
                  <Button
                    className="icon-button"
                    aria-label={"Edit " + c.name}
                    onClick={() => open("class", c)}
                  >
                    <Pencil size={15} />
                  </Button>
                  <Button
                    className="icon-button danger-link"
                    disabled={c.status !== "Cancelled"}
                    aria-label={"Delete " + c.name}
                    onClick={() =>
                      confirm(
                        "delete_class",
                        { id: c.id },
                        "Delete cancelled schedule?",
                        "This removes the cancelled schedule and its bookings. Payment history is retained.",
                      )
                    }
                  >
                    <Trash2 size={15} />
                  </Button>
                </div>,
              ]),
          )}
        </section>
      ) : (
        <>
          <section className="class-types-section">
            <div className="section-heading">
              <div>
                <h2>Signature Classes</h2>
                <p>Explore fun, high-energy classes.</p>
              </div>
              {classTypes.length > 0 && (
                <Button
                  variant="secondary"
                  onClick={() => open('class-type-catalog')}
                >
                  View all
                </Button>
              )}
            </div>
            <div className="class-type-grid">
              {classTypes.slice(0, 6).map((classType) => (
                <ClassTypeCard key={classType.id} classType={classType} />
              ))}
            </div>
            {!classTypes.length && (
              <div className="empty">New class types are on their way.</div>
            )}
          </section>

          <section className="all-classes-section">
            <div className="section-heading">
              <div>
                <h2>Explore All Classes Schedule</h2>
                <p>Browse every available session.</p>
              </div>
            </div>
          <div className="filter-row">
            <div className="date-tabs" aria-label="Filter classes by date">
              <Button
                className={!classDate ? 'selected' : ''}
                onClick={() => setClassDate('')}
              >
                All
              </Button>
              {weekDates.map((item) => (
                <Button
                  key={item.value}
                  className={classDate === item.value ? 'selected' : ''}
                  onClick={() => setClassDate(item.value)}
                >
                  {item.label}
                </Button>
              ))}
            </div>
            <input
              className="search"
              placeholder="Search classes or trainers…"
              aria-label="Search classes"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="class-grid">
            {upcoming
              .filter(
                (c: any) =>
                  (!classDate || malaysiaDate(c.starts_at) === classDate) &&
                  (c.name + ' ' + c.trainer).toLowerCase().includes(search.toLowerCase()),
              )
              .map(classCard)}
          </div>
          {!upcoming.filter(
            (c: any) =>
              (!classDate || malaysiaDate(c.starts_at) === classDate) &&
              (c.name + ' ' + c.trainer)
                .toLowerCase()
                .includes(search.toLowerCase()),
          ).length && (
            <div className="empty">
              Oops! No classes are available for this date.
            </div>
          )}
          <div className="notice">
            Confirm your class choice to reserve a slot, then review the invoice
            and choose a payment method. Cash payments are verified at the front
            desk.
          </div>
          </section>
        </>
      )}
    </>
  );
}
