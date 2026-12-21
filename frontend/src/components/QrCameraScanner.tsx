"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import jsQR from "jsqr";

interface QrCameraScannerProps {
  onScan: (decodedText: string) => void;
  active: boolean;
  onActiveChange?: (active: boolean) => void;
  cooldownMs?: number;
  startLabel?: string;
  stopLabel?: string;
  compact?: boolean;
}

export default function QrCameraScanner({
  onScan,
  active,
  onActiveChange,
  cooldownMs = 2500,
  startLabel = "Start Camera Scanner",
  stopLabel = "Stop Camera",
  compact = false,
}: QrCameraScannerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastScanRef = useRef<{ value: string; at: number }>({ value: "", at: 0 });
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  const [camError, setCamError] = useState("");
  const [starting, setStarting] = useState(false);

  const stopStream = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  useEffect(() => {
    if (!active) {
      stopStream();
      return;
    }

    let cancelled = false;
    setCamError("");
    setStarting(true);

    async function start() {
      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        setCamError("Camera API is not available in this browser or context (requires localhost or HTTPS). Use USB scanner or enter code manually.");
        setStarting(false);
        onActiveChange?.(false);
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" }, width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.setAttribute("playsinline", "true");
          await videoRef.current.play();
        }
        setStarting(false);

        const tick = () => {
          if (cancelled) return;
          const video = videoRef.current;
          const canvas = canvasRef.current;
          if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA && video.videoWidth > 0) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            const ctx = canvas.getContext("2d", { willReadFrequently: true });
            if (ctx) {
              ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
              const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
              const code = jsQR(imgData.data, imgData.width, imgData.height, { inversionAttempts: "dontInvert" });
              if (code && code.data) {
                const now = Date.now();
                const val = code.data.trim();
                if (val && (val !== lastScanRef.current.value || now - lastScanRef.current.at > cooldownMs)) {
                  lastScanRef.current = { value: val, at: now };
                  onScanRef.current(val);
                }
              }
            }
          }
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      } catch (e) {
        if (!cancelled) {
          const msg = e instanceof Error ? e.message : "Could not access camera.";
          setCamError(`Camera unavailable (${msg}). Use a USB QR scanner or type the code manually.`);
          setStarting(false);
          onActiveChange?.(false);
        }
      }
    }

    start();

    return () => {
      cancelled = true;
      stopStream();
    };
  }, [active, cooldownMs, onActiveChange, stopStream]);

  return (
    <div className="d-flex flex-column gap-2">
      <div className="d-flex align-items-center gap-2">
        <button
          type="button"
          onClick={() => onActiveChange?.(!active)}
          className={`btn btn-sm ${active ? "btn-outline-danger" : "btn-primary"}`}
          disabled={starting}
        >
          <i className={`ph ${active ? "ph-camera-slash" : "ph-camera"} me-1`} />
          {starting ? "Starting Camera..." : active ? stopLabel : startLabel}
        </button>
        {active && !starting && (
          <span className="badge bg-success-subtle text-success border border-success-subtle">
            Live scanning...
          </span>
        )}
      </div>

      {camError && (
        <div className="alert alert-warning small py-2 px-3 mb-0">{camError}</div>
      )}

      {active && (
        <div
          className="position-relative rounded overflow-hidden border bg-dark mx-auto"
          style={{ width: "100%", maxWidth: compact ? 320 : 420, aspectRatio: "4 / 3" }}
        >
          <video
            ref={videoRef}
            muted
            playsInline
            style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
          />
          <div
            className="position-absolute top-50 start-50 translate-middle border border-2 border-info rounded"
            style={{ width: "62%", height: "62%", pointerEvents: "none", boxShadow: "0 0 0 9999px rgba(0,0,0,0.28)" }}
          />
          <canvas ref={canvasRef} style={{ display: "none" }} />
        </div>
      )}
    </div>
  );
}
