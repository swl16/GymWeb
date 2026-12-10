"use client";
import Badge from "@/components/ui/Badge";
import { table } from "@/components/ui/DataTable";
import { useGym } from "@/features/app/GymProvider";
import { date, time } from "@/lib/domain/format";
import TrainerSessionActions from "./TrainerSessionActions";
/** Read-only member attendance and the trainer's own session check-in/out. */
export default function TrainerAttendancePanel() {
  const { data, trainerClasses, nameOf } = useGym();
  return (
    <>
      <section className="panel mb">
        <div className="panel-heading">
          <div>
            <h2>My Class Attendance</h2>
            <p>
              Check in when starting your class and check out after it finishes.
              Check-in opens 30 minutes before the start time.
            </p>
          </div>
        </div>
        {table(
          ["Class", "Date / time", "Room", "My attendance"],
          trainerClasses.map((c) => [
            c.name,
            <>
              {date(c.starts_at)}
              <small>
                {time(c.starts_at)} – {time(c.ends_at)}
              </small>
            </>,
            c.room,
            <TrainerSessionActions schedule={c} />,
          ]),
          "No classes assigned yet.",
        )}
      </section>
      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>Members’ Class Attendance</h2>
            <p>View attendance for your assigned classes.</p>
          </div>
        </div>
        {table(
          ["Class", "Date / time", "Member", "Status", "Check-in", "Check-out"],
          trainerClasses.flatMap((c) =>
            data.class_bookings
              .filter((b) => b.schedule_id === c.id && b.status === "Booked")
              .map((b) => {
                const visit = data.gym_attendance.find(
                  (v) => v.booking_id === b.id,
                );
                return [
                  c.name,
                  <>
                    {date(c.starts_at)}
                    <small>{time(c.starts_at)}</small>
                  </>,
                  nameOf(b.user_id),
                  <Badge
                    status={
                      visit?.check_out
                        ? "Checked out"
                        : visit
                          ? "Checked in"
                          : "Not checked in"
                    }
                  />,
                  visit ? time(visit.check_in) : "—",
                  visit?.check_out ? time(visit.check_out) : "—",
                ];
              }),
          ),
          "No confirmed members for your assigned classes.",
        )}
      </section>
    </>
  );
}
