"use client";

import React, { useEffect, useRef, useState } from "react";
import { FaIcon } from "@/components/admin/FaIcon";

interface WebcamCaptureModalProps {
  onCapture: (file: File) => void;
  disabled?: boolean;
}

export default function WebcamCaptureModal({ onCapture, disabled }: WebcamCaptureModalProps) {
  const [open, setOpen] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [starting, setStarting] = useState(false);
  const [capturedPreview, setCapturedPreview] = useState<string | null>(null);
  const [capturedFile, setCapturedFile] = useState<File | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  function stopStream() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  }

  useEffect(() => {
    if (!open) {
      stopStream();
      return;
    }
    let cancelled = false;

    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      return;
    }

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment" }, audio: false })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      })
      .catch((err) => {
        if (cancelled) return;
        const msg =
          err instanceof Error && err.name === "NotAllowedError"
            ? "Camera permission was denied. Please allow camera access or upload an invoice file."
            : "No camera detected or camera unavailable. Please upload an image file instead.";
        setCameraError(msg);
      })
      .finally(() => {
        if (!cancelled) setStarting(false);
      });

    return () => {
      cancelled = true;
      stopStream();
    };
  }, [open]);

  function openModal() {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setCameraError("Camera access is not supported in this browser or context. Please upload an image file instead.");
      setStarting(false);
    } else {
      setCameraError("");
      setStarting(true);
    }
    setCapturedPreview(null);
    setCapturedFile(null);
    setOpen(true);
  }

  function handleSnap() {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      setCameraError("Camera stream is not ready yet.");
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `webcam-invoice-${Date.now()}.jpg`, { type: "image/jpeg" });
        setCapturedFile(file);
        setCapturedPreview(canvas.toDataURL("image/jpeg", 0.9));
      },
      "image/jpeg",
      0.9
    );
  }

  function handleUsePhoto() {
    if (!capturedFile) return;
    onCapture(capturedFile);
    setOpen(false);
  }

  return (
    <>
      <button
        type="button"
        className="btn btn-warning text-dark d-inline-flex align-items-center gap-2"
        disabled={disabled}
        onClick={openModal}
      >
        <FaIcon name="camera" />
        <span>Take Webcam</span>
      </button>

      {open && (
        <div
          className="modal fade show d-block"
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          style={{ backgroundColor: "rgba(15, 23, 42, 0.55)" }}
        >
          <div className="modal-dialog modal-lg modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">
                  <FaIcon name="camera" className="me-2" />Capture Invoice Photo
                </h5>
                <button type="button" className="btn-close" aria-label="Close" onClick={() => setOpen(false)} />
              </div>
              <div className="modal-body">
                {cameraError ? (
                  <div className="alert alert-warning mb-0">{cameraError}</div>
                ) : (
                  <div className="row g-3 align-items-center">
                    <div className="col-md-6 text-center">
                      <div className="border rounded bg-dark overflow-hidden" style={{ minHeight: "220px" }}>
                        {starting ? (
                          <div className="text-white-50 p-5 small">Starting camera...</div>
                        ) : (
                          <video
                            ref={videoRef}
                            autoPlay
                            playsInline
                            muted
                            style={{ width: "100%", maxHeight: "280px", objectFit: "cover" }}
                          />
                        )}
                      </div>
                      <button
                        type="button"
                        className="btn btn-primary mt-2"
                        disabled={starting}
                        onClick={handleSnap}
                      >
                        <FaIcon name="aperture" className="me-1" />Take Picture
                      </button>
                    </div>
                    <div className="col-md-6 text-center">
                      <div
                        className="border rounded bg-light d-flex align-items-center justify-content-center overflow-hidden"
                        style={{ minHeight: "220px" }}
                      >
                        {capturedPreview ? (
                          <img
                            src={capturedPreview}
                            alt="Captured preview"
                            style={{ width: "100%", maxHeight: "280px", objectFit: "contain" }}
                          />
                        ) : (
                          <span className="text-muted small px-3">Your captured invoice will appear here...</span>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setOpen(false)}>
                  Close
                </button>
                {!cameraError && (
                  <button
                    type="button"
                    className="btn btn-success"
                    disabled={!capturedFile}
                    onClick={handleUsePhoto}
                  >
                    Use Captured Photo
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
