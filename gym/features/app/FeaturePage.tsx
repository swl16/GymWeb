"use client";
import Button from "@/components/ui/Button";
import FeatureContent from "./FeatureContent";
import { useGym } from "./GymProvider";
/** FULL PAGE FORMS: normal document scrolling, no backdrop or dialog semantics. */
export default function FeaturePage() {
  const { pageRoute, routeReady, missingRecord, values, setModal } = useGym();
  if (!routeReady) return <p role="status">Loading page…</p>;
  return (
    <section
      className={
        "feature-page panel" +
        (pageRoute.type === "staff-admin" ? " feature-page--wide" : "") +
        (["checkout", "add-card"].includes(pageRoute.type)
          ? " feature-page--payment"
          : "")
      }
      aria-label={pageRoute.title || "PULSE"}
    >
      {pageRoute.parent &&
        !["checkout", "add-card"].includes(pageRoute.type) && (
          <div className="feature-page-navigation">
            <Button variant="text" onClick={() => setModal(null)}>
              ← {pageRoute.parent ? "Back to workspace" : "Back to home"}
            </Button>
          </div>
        )}
      {missingRecord ? (
        <>
          <h2>Record unavailable</h2>
          <p>
            This record could not be found or is not available to your account.
          </p>
        </>
      ) : (
        <FeatureContent
          key={pageRoute.type + (values.id || values.target_id || "new")}
          type={pageRoute.type}
        />
      )}
    </section>
  );
}
