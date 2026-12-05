"use client";
import Modal from "@/components/ui/Modal";
import SignInRequiredDialog from "@/features/auth/SignInRequiredDialog";
import { popupTypes } from "@/lib/navigation/routes.mjs";
import FeatureContent from "./FeatureContent";
import { useGym } from "./GymProvider";
/** Only confirmations and fitness/log actions remain dialogs. */
export default function AppModals() {
  const { modal, values, busy, setModal } = useGym();
  if (!modal || !popupTypes.has(modal.type)) return null;
  return (
    <Modal
      key={modal.type + (values.id || "")}
      title={
        modal.title ||
        (modal.type === "sign-in-required" ? "Sign in required" : modal.type)
      }
      busy={busy}
      onClose={() => setModal(null)}
    >
      {modal.type === "sign-in-required" ? (
        <SignInRequiredDialog />
      ) : (
        <FeatureContent type={modal.type} />
      )}
    </Modal>
  );
}
