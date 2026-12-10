"use client";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import { useGym } from "@/features/app/GymProvider";
import { parsePass } from "@/lib/domain/attendance.mjs";
import type { AttendancePassDetails } from "@/lib/domain/models";
import { date, time } from "@/lib/domain/format";
import { Camera, CheckCircle2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
/** Inspect a live pass before explicitly recording attendance; stop camera tracks on every exit. */
export default function AttendanceScanner() {
  const { lookupPass, redeemPass } = useGym();
  const [value, setValue] = useState(""),
    [token, setToken] = useState("");
  const [error, setError] = useState(""),
    [result, setResult] = useState("");
  const [details, setDetails] = useState<AttendancePassDetails | null>(null);
  const [busy, setBusy] = useState(false),
    [camera, setCamera] = useState(false);
  const video = useRef<HTMLVideoElement>(null),
    controls = useRef<{ stop: () => void } | null>(null),
    lock = useRef(false),
    mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      controls.current?.stop();
    };
  }, []);
  function clear() {
    setDetails(null);
    setToken("");
    setError("");
    setResult("");
  }
  async function inspect(raw: string) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    clear();
    controls.current?.stop();
    setCamera(false);
    try {
      const pass = parsePass(raw),
        response = await lookupPass(pass);
      if (mounted.current) {
        setDetails(response);
        setToken(pass);
      }
    } catch (e) {
      if (mounted.current)
        setError(e instanceof Error ? e.message : "Unable to read this pass.");
    } finally {
      if (mounted.current) setBusy(false);
      lock.current = false;
    }
  }
  async function record(direction: "in" | "out") {
    if (lock.current || !token) return;
    lock.current = true;
    setBusy(true);
    setError("");
    setResult("");
    try {
      const response = await redeemPass(token, direction);
      if (mounted.current) {
        setDetails(response);
        setResult(response.message || "Attendance recorded.");
      }
    } catch (e) {
      if (mounted.current)
        setError(
          e instanceof Error ? e.message : "Unable to record attendance.",
        );
    } finally {
      if (mounted.current) setBusy(false);
      lock.current = false;
    }
  }
  async function start() {
    clear();
    setCamera(true);
    try {
      const { BrowserQRCodeReader } = await import("@zxing/browser");
      if (!video.current) throw Error("Camera preview unavailable.");
      const reader = new BrowserQRCodeReader();
      const nextControls = await reader.decodeFromVideoDevice(
        undefined,
        video.current,
        (scan, _error, control) => {
          if (scan && mounted.current) {
            control.stop();
            inspect(scan.getText());
          }
        },
      );
      if (mounted.current) controls.current = nextControls;
      else nextControls.stop();
    } catch (e) {
      if (mounted.current) {
        setCamera(false);
        setError(
          e instanceof Error
            ? e.message
            : "Camera unavailable. Paste the pass code below.",
        );
      }
    }
  }
  return (
    <div>
      <div className="eyebrow">PULSE / STAFF ATTENDANCE</div>
      <h2>Scan attendance QR</h2>
      <p>
        Scan the member’s booking QR pass, review their details, then press
        Check in. You can also check them out after class from Attendance
        history.
      </p>
      <video
        ref={video}
        className={"qr-video " + (camera ? "visible" : "")}
        muted
        playsInline
      />
      {!camera ? (
        <Button variant="secondary" disabled={busy} onClick={start}>
          <Camera size={16} />
          Start camera
        </Button>
      ) : (
        <Button
          variant="secondary"
          onClick={() => {
            controls.current?.stop();
            setCamera(false);
          }}
        >
          Stop camera
        </Button>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          inspect(value);
        }}
      >
        <label className="stacked-field">
          Or paste attendance pass
          <textarea
            value={value}
            required
            disabled={busy || camera}
            placeholder="pulse:attendance:v1:…"
            onChange={(e) => {
              setValue(e.target.value);
              clear();
            }}
          />
        </label>
        <Button variant="primary" type="submit" disabled={busy || camera}>
          {busy ? "Loading…" : "View pass details"}
        </Button>
      </form>
      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}
      {result && (
        <div className="checkin-success" role="status">
          <CheckCircle2 size={22} />
          {result}
        </div>
      )}
      {details && (
        <section
          className="attendance-scan-result panel"
          aria-label="Scanned booking details"
        >
          <div className="panel-heading">
            <h2>{details.member_name}</h2>
            <Badge status={details.attendance_status} />
          </div>
          <dl>
            <div>
              <dt>Username</dt>
              <dd>{details.username}</dd>
            </div>
            <div>
              <dt>Booking ID</dt>
              <dd>{details.booking_id}</dd>
            </div>
            <div>
              <dt>Class</dt>
              <dd>{details.class_name}</dd>
            </div>
            <div>
              <dt>Date</dt>
              <dd>{date(details.starts_at)}</dd>
            </div>
            <div>
              <dt>Time (Malaysia)</dt>
              <dd>
                {time(details.starts_at)} – {time(details.ends_at)}
              </dd>
            </div>
            <div>
              <dt>Room</dt>
              <dd>{details.room}</dd>
            </div>
            <div>
              <dt>Booking status</dt>
              <dd>{details.booking_status}</dd>
            </div>
            <div>
              <dt>Class status</dt>
              <dd>{details.class_status}</dd>
            </div>
            <div>
              <dt>Checked in</dt>
              <dd>
                {details.check_in
                  ? date(details.check_in) + " · " + time(details.check_in)
                  : "Not checked in"}
              </dd>
            </div>
            <div>
              <dt>Checked out</dt>
              <dd>
                {details.check_out
                  ? date(details.check_out) + " · " + time(details.check_out)
                  : "Not checked out"}
              </dd>
            </div>
          </dl>
          <div className="actions">
            <Button
              variant="primary"
              disabled={busy || !details.can_check_in}
              onClick={() => record("in")}
            >
              Check in
            </Button>
            <Button
              variant="secondary"
              disabled={busy || !details.can_check_out}
              onClick={() => record("out")}
            >
              Check out
            </Button>
            <Button
              variant="text"
              disabled={busy}
              onClick={() => inspect(token)}
            >
              Refresh details
            </Button>
          </div>
          {!details.check_in && !details.can_check_in && (
            <p className="attendance-help">
              Check-in requires a confirmed active class booking within the
              attendance window.
            </p>
          )}
          {details.check_in && !details.check_out && !details.can_check_out && (
            <p className="attendance-help">
              Check-out becomes available after the class finishes.
            </p>
          )}
        </section>
      )}
    </div>
  );
}
