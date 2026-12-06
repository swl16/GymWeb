"use client";
import { useEffect, useState } from "react";
import { useGym } from "@/features/app/GymProvider";
import Button from "@/components/ui/Button";
import StaffForm, { type StaffInput } from "./StaffForm";
import { staffRequest } from "./staff-client";
import type { StaffRecord } from "@/lib/domain/models";
/** STAFF PROFILE PAGE: separate create/edit route, authorized via HttpOnly admin session. */
export default function StaffProfilePage({
  editing = false,
}: {
  editing?: boolean;
}) {
  const { open, values, notify } = useGym();
  const id = values.id;
  const [loading, setLoading] = useState(true);
  const [record, setRecord] = useState<StaffRecord | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    staffRequest<{ data: StaffRecord[] }>("GET")
      .then(({ data }) => {
        if (!active) return;
        const found = editing
          ? data.find((staff) => staff.staff_id === id)
          : null;
        if (editing && !found)
          throw Error(
            "Staff record unavailable. Return to the staff list and select a staff member.",
          );
        setRecord(found || null);
      })
      .catch((e) => {
        if (active) setError(e.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [editing, id]);
  async function save(input: StaffInput) {
    await staffRequest(editing ? "PATCH" : "POST", {
      ...input,
      ...(editing ? { id } : {}),
    });
    notify(editing ? "Staff information updated." : "Staff account created.");
    open("staff-admin");
  }
  return (
    <section className="staff-profile-page">
      <Button variant="text" onClick={() => open("staff-admin")}>
        Back to staff members
      </Button>
      {loading ? (
        <p role="status">Checking administrator access…</p>
      ) : error ? (
        <div className="error" role="alert">
          <p>{error}</p>
          <Button variant="text" onClick={() => open("admin-login")}>
            Admin sign in
          </Button>
        </div>
      ) : (
        <StaffForm
          key={record?.staff_id || "new"}
          onSave={save}
          onCancel={() => open("staff-admin")}
          initialValues={
            record
              ? {
                  username: record.username,
                  name: record.staff_name,
                  gender: record.gender,
                  phone: record.phone_no,
                  email: record.email,
                }
              : undefined
          }
        />
      )}
    </section>
  );
}
