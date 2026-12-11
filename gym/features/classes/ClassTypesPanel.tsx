'use client';
import ClassPicture from '@/components/ui/ClassPicture';
import Button from '@/components/ui/Button';
import { table } from '@/components/ui/DataTable';
import { useGym } from '@/features/app/GymProvider';
import { money } from '@/lib/validation.mjs';
import { Trash2 } from 'lucide-react';
/** CLASS CATALOG UI: create definitions before assigning dated sessions and trainers. */
export default function ClassTypesPanel() {
  const { data, open, confirm, notify } = useGym();
  return (
    <section className="panel mb">
      <div className="panel-heading">
        <div>
          <h2>Class types</h2>
          <p>Create a class type, then add its sessions below.</p>
        </div>
        <Button variant="primary" onClick={() => open("class-type")}>
          Add class type
        </Button>
      </div>
      {table(
        [
          "Picture",
          "Class name",
          "Category",
          "Default fee",
          "Capacity",
          "Action",
        ],
        data.class_types
          .filter((c) => !c.archived)
          .map((c) => [
            <ClassPicture
              name={c.name}
              imagePath={c.image_path}
              className="class-type-thumbnail"
            />,
            <Button
              variant="text"
              onClick={() => open('class-type-details', { id: c.id })}
            >
              {c.name}
            </Button>,
            c.category,
            money(c.fee),
            c.default_capacity,
            <div className="actions" key={c.id}>
              <Button variant="text" onClick={() => open('class-type', c)}>
                Edit
              </Button>
              <Button
                className="icon-button danger-link"
                aria-label={'Delete ' + c.name}
                disabled={data.class_schedules.some(
                  (schedule) =>
                    schedule.class_id === c.id &&
                    schedule.status === 'Active' &&
                    new Date(schedule.starts_at) > new Date(),
                )}
                title={
                  data.class_schedules.some(
                    (schedule) =>
                      schedule.class_id === c.id &&
                      schedule.status === 'Active' &&
                      new Date(schedule.starts_at) > new Date(),
                  )
                    ? 'This class type has upcoming active sessions.'
                    : 'Delete class type'
                }
                onClick={() => {
                  const hasUpcoming = data.class_schedules.some(
                    (schedule) =>
                      schedule.class_id === c.id &&
                      schedule.status === 'Active' &&
                      new Date(schedule.starts_at) > new Date(),
                  );
                  if (hasUpcoming) {
                    notify(
                      'This class type has upcoming active sessions and cannot be deleted.',
                    );
                    return;
                  }
                  confirm(
                    'delete_class_type',
                    { id: c.id },
                    'Delete class type?',
                    'This removes the class type from new selections and catalogs. Existing schedules and history are retained.',
                  );
                }}
              >
                <Trash2 size={15} />
              </Button>
            </div>,
          ]),
        "No class types yet. Add your first class type.",
      )}
    </section>
  );
}
