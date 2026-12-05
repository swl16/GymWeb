"use client";
import Button from "@/components/ui/Button";
import { useGym } from "@/features/app/GymProvider";
import { LogIn } from "lucide-react";
/** GUEST ACCESS MESSAGE: action remains blocked until a verified account is signed in. */
export default function SignInRequiredDialog() {
  const { modal, open, setModal } = useGym();
  return (
    <>
      <div className="modal-symbol">
        <LogIn size={24} />
      </div>
      <h2>Sign in to continue</h2>
      <p>Please sign in to your PULSE account to use this feature.</p>
      <div className="modal-actions">
        <Button variant="secondary" onClick={() => setModal(null)}>
          Not now
        </Button>
        <Button
          variant="primary"
          onClick={() => {
            const next = modal?.next;
            setModal(null);
            open("login", { next });
          }}
        >
          Go to login
        </Button>
      </div>
    </>
  );
}
