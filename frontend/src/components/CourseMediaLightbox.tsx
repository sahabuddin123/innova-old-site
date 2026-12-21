"use client";

import { useEffect, useState } from "react";

function extractYoutubeEmbedUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const u = new URL(trimmed);
    if (u.hostname.includes("youtu.be")) {
      const id = u.pathname.replace("/", "").trim();
      return id ? `https://www.youtube.com/embed/${id}?autoplay=1&rel=0` : null;
    }
    if (u.hostname.includes("youtube.com")) {
      if (u.pathname.startsWith("/embed/")) {
        return `${trimmed}${trimmed.includes("?") ? "&" : "?"}autoplay=1`;
      }
      const v = u.searchParams.get("v");
      if (v) return `https://www.youtube.com/embed/${v}?autoplay=1&rel=0`;
    }
  } catch {
    return null;
  }
  return null;
}

export default function CourseMediaLightbox({
  imageUrl,
  videoUrl,
  title,
}: {
  imageUrl: string;
  videoUrl: string;
  title: string;
}) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"video" | "image">("video");

  const embedUrl = extractYoutubeEmbedUrl(videoUrl);
  const hasVideo = Boolean(embedUrl || (videoUrl && videoUrl.trim() && videoUrl !== "#"));

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const openModal = (preferred: "video" | "image") => {
    setMode(preferred === "video" && hasVideo ? "video" : "image");
    setOpen(true);
  };

  return (
    <>
      <div className="pg_banner_img position-relative" style={{ zIndex: 1 }}>
        <button
          type="button"
          onClick={() => openModal(hasVideo ? "video" : "image")}
          aria-label="Play Course Video"
          className="play-button w-48 h-48 flex-center bg-main-600 text-white rounded-circle text-xl position-absolute top-50 start-50 translate-middle border-0"
          style={{ cursor: "pointer", zIndex: 2 }}
        >
          <i className="ph-fill ph-play"></i>
        </button>
        {Boolean(imageUrl) && (
          <img
            className="img-fluid w-100 video_thumb"
            src={imageUrl}
            alt={title}
            onClick={() => openModal("image")}
            style={{ cursor: "pointer" }}
          />
        )}
      </div>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          className="innova-lightbox-backdrop"
          onClick={() => setOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(10, 15, 28, 0.86)",
            backdropFilter: "blur(4px)",
            zIndex: 9999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
        >
          <div
            className="innova-lightbox-panel"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: "920px",
              background: "#0f172a",
              borderRadius: "16px",
              overflow: "hidden",
              boxShadow: "0 24px 60px rgba(0,0,0,0.5)",
              border: "1px solid rgba(255,255,255,0.12)",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "12px 18px",
                background: "#1e293b",
                color: "#fff",
                gap: "12px",
              }}
            >
              <span style={{ fontWeight: 600, fontSize: "15px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {title}
              </span>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", flexShrink: 0 }}>
                {hasVideo && Boolean(imageUrl) && (
                  <>
                    <button
                      type="button"
                      onClick={() => setMode("video")}
                      style={{
                        border: "none",
                        borderRadius: "999px",
                        padding: "5px 12px",
                        fontSize: "12px",
                        fontWeight: 600,
                        cursor: "pointer",
                        background: mode === "video" ? "#2563eb" : "rgba(255,255,255,0.12)",
                        color: "#fff",
                      }}
                    >
                      Video
                    </button>
                    <button
                      type="button"
                      onClick={() => setMode("image")}
                      style={{
                        border: "none",
                        borderRadius: "999px",
                        padding: "5px 12px",
                        fontSize: "12px",
                        fontWeight: 600,
                        cursor: "pointer",
                        background: mode === "image" ? "#2563eb" : "rgba(255,255,255,0.12)",
                        color: "#fff",
                      }}
                    >
                      Image
                    </button>
                  </>
                )}
                <button
                  type="button"
                  aria-label="Close lightbox"
                  onClick={() => setOpen(false)}
                  style={{
                    width: "34px",
                    height: "34px",
                    borderRadius: "50%",
                    border: "none",
                    background: "rgba(255,255,255,0.14)",
                    color: "#fff",
                    fontSize: "20px",
                    lineHeight: 1,
                    cursor: "pointer",
                  }}
                >
                  ×
                </button>
              </div>
            </div>

            <div style={{ background: "#000", position: "relative" }}>
              {mode === "video" && embedUrl ? (
                <div style={{ position: "relative", paddingBottom: "56.25%", height: 0 }}>
                  <iframe
                    src={embedUrl}
                    title={title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    style={{
                      position: "absolute",
                      top: 0,
                      left: 0,
                      width: "100%",
                      height: "100%",
                      border: 0,
                    }}
                  />
                </div>
              ) : mode === "video" && hasVideo ? (
                <video
                  src={videoUrl}
                  controls
                  autoPlay
                  style={{ width: "100%", maxHeight: "78vh", display: "block" }}
                />
              ) : (
                <img
                  src={imageUrl}
                  alt={title}
                  style={{
                    width: "100%",
                    maxHeight: "78vh",
                    objectFit: "contain",
                    display: "block",
                    margin: "0 auto",
                  }}
                />
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
