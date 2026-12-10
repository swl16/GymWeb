'use client';
import { useGym } from '@/features/app/GymProvider';
import EntityForm from '@/features/forms/EntityForm';
import { formDefs } from '@/features/forms/field-definitions';
import { useEffect, useRef } from 'react';
/** CLASS SCHEDULE FORM UI: labels and limits are defined in field-definitions.ts. */
export default function ClassForm() {
  const { values, setDirtyForm, setModal, formRevision } = useGym();
  const initialValues = useRef(
    JSON.stringify({
      name: values.name || '',
      category: values.category || '',
      class_id: values.class_id || '',
      starts_at: values.starts_at || '',
      ends_at: values.ends_at || '',
      trainer_id: values.trainer_id || '',
      room: values.room || '',
      fee: values.fee ?? '',
      capacity: values.capacity ?? '',
      status: values.status || '',
      description: values.description || '',
    }),
  );
  const currentValues = JSON.stringify({
    name: values.name || '',
    category: values.category || '',
    class_id: values.class_id || '',
    starts_at: values.starts_at || '',
    ends_at: values.ends_at || '',
    trainer_id: values.trainer_id || '',
    room: values.room || '',
    fee: values.fee ?? '',
    capacity: values.capacity ?? '',
    status: values.status || '',
    description: values.description || '',
  });
  const previousRevision = useRef(formRevision);
  if (previousRevision.current !== formRevision) {
    previousRevision.current = formRevision;
    initialValues.current = currentValues;
  }
  const dirty = currentValues !== initialValues.current;

  useEffect(() => {
    setDirtyForm(dirty);
    return () => setDirtyForm(false);
  }, [dirty, setDirtyForm]);

  return (
    <EntityForm
      form="class"
      title={values.id ? 'Edit class schedule' : 'Add class schedule'}
      fields={formDefs.class}
      onCancel={() => setModal(null)}
    />
  );
}
