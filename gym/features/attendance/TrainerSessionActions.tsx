"use client";
import { useEffect, useState } from "react";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import { useGym } from "@/features/app/GymProvider";
import { time } from "@/lib/domain/format";
import type { ClassSchedule } from "@/lib/domain/models";
/** Trainers record their own teaching attendance, independently of member visits. */
export default function TrainerSessionActions({
  schedule,
}: {
  schedule: ClassSchedule;
}) {
  const { data, user, busy, act } = useGym();
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  const visit = data.trainer_attendance?.find(
    (v) => v.schedule_id === schedule.id && v.trainer_id === user?.id,
  );
  const canIn =
    !visit &&
    schedule.status === "Active" &&
    now >= Date.parse(schedule.starts_at) - 1800000 &&
    now < Date.parse(schedule.ends_at);
  const canOut =
    Boolean(visit && !visit.check_out) && now >= Date.parse(schedule.ends_at);
  const actionHelp = visit?.check_out
    ? "Attendance completed."
    : visit
      ? now < Date.parse(schedule.ends_at)
        ? `Check-out opens at ${time(schedule.ends_at)}.`
        : "Check-out is available now."
      : now < Date.parse(schedule.starts_at) - 1800000
        ? `Check-in opens at ${time(
            new Date(
              Date.parse(schedule.starts_at) - 1800000,
            ).toISOString(),
          )}.`
        : now >= Date.parse(schedule.ends_at)
          ? "The attendance window has closed."
          : "Check-in is available now.";
  return (
    <div>
      <Badge
        status={
          visit?.check_out
            ? "Checked out"
            : visit
              ? "Checked in"
              : "Not checked in"
        }
      />
      {visit && (
        <small>
          In: {time(visit.check_in)} · Out:{" "}
          {visit.check_out ? time(visit.check_out) : "—"}
        </small>
      )}
      <div className="actions">
        <Button
          variant="primary"
          disabled={busy || !canIn}
          onClick={() =>
            act(
              "trainer_attendance",
              { schedule_id: schedule.id, direction: "in" },
              "Your class check-in was recorded.",
            )
          }
        >
          Check in
        </Button>
        <Button
          variant="secondary"
          disabled={busy || !canOut}
          onClick={() =>
            act(
              "trainer_attendance",
              { schedule_id: schedule.id, direction: "out" },
              "Your class check-out was recorded.",
            )
          }
        >
          Check out
        </Button>
      </div>
      <small className="attendance-help">{actionHelp}</small>
    </div>
  );
}
