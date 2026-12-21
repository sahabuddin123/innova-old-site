"use client";

import { useEffect, useId, useRef, useState } from "react";
import type QuillType from "quill";
import "quill/dist/quill.snow.css";
import { apiFetch, assetUrl } from "@/lib/api";
import { plainTextToEditorHtml, stripHtmlTags } from "@/lib/sanitizeHtml";

interface RichTextEditorProps {
  id?: string;
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  minHeight?: number;
}

function cleanEditorHtml(html: string): string {
  const trimmed = html.trim();
  if (!trimmed || trimmed === "<p></p>" || trimmed === "<p><br></p>") {
    return "";
  }
  return trimmed;
}

export default function RichTextEditor({
  id,
  value,
  onChange,
  placeholder = "Write formatted content here...",
  minHeight = 200,
}: RichTextEditorProps) {
  const generatedId = useId();
  const editorId = id || `richtext-${generatedId}`;
  const hostRef = useRef<HTMLDivElement | null>(null);
  const quillRef = useRef<QuillType | null>(null);
  const onChangeRef = useRef(onChange);
  const lastValueRef = useRef<string>("");
  const savedRangeRef = useRef<{ index: number; length: number } | null>(null);

  const [imageModalOpen, setImageModalOpen] = useState(false);
  const [imageTab, setImageTab] = useState<"upload" | "url">("upload");
  const [imageUrl, setImageUrl] = useState("");
  const [imageAlt, setImageAlt] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);
  const [imageError, setImageError] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let cancelled = false;
    host.innerHTML = "";
    const mountNode = document.createElement("div");
    mountNode.id = editorId;
    host.appendChild(mountNode);

    void import("quill").then(({ default: Quill }) => {
      if (cancelled || !hostRef.current) return;

      const quill = new Quill(mountNode, {
        theme: "snow",
        placeholder,
        modules: {
          toolbar: {
            container: [
              [{ header: [2, 3, false] }],
              ["bold", "italic", "underline", "strike"],
              [{ list: "ordered" }, { list: "bullet" }],
              [{ indent: "-1" }, { indent: "+1" }],
              [{ align: [] }],
              ["link", "image"],
              ["clean"],
            ],
            handlers: {
              image: () => {
                savedRangeRef.current = quill.getSelection(true) || {
                  index: quill.getLength(),
                  length: 0,
                };
                setImageError("");
                setImageUrl("");
                setImageAlt("");
                setImageTab("upload");
                setImageModalOpen(true);
              },
            },
          },
        },
      });

      const editorSurface = host.querySelector(".ql-editor") as HTMLElement | null;
      if (editorSurface) {
        editorSurface.style.minHeight = `${minHeight}px`;
      }

      const initialHtml = plainTextToEditorHtml(value);
      if (initialHtml) {
        quill.clipboard.dangerouslyPasteHTML(initialHtml, "silent");
      }
      lastValueRef.current = value || "";

      quill.on("text-change", (_delta, _oldDelta, source) => {
        if (source === "silent") return;
        const rawHtml =
          typeof quill.getSemanticHTML === "function"
            ? quill.getSemanticHTML()
            : quill.root.innerHTML;
        const next = cleanEditorHtml(rawHtml);
        lastValueRef.current = next;
        onChangeRef.current(next);
      });

      quillRef.current = quill;
    });

    return () => {
      cancelled = true;
      quillRef.current = null;
      host.innerHTML = "";
    };
    // Initialize once per mount; external value updates are handled in the sync effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editorId]);

  useEffect(() => {
    const quill = quillRef.current;
    if (!quill) return;

    const incoming = value || "";
    if (incoming === lastValueRef.current) return;

    const currentSemantic =
      typeof quill.getSemanticHTML === "function"
        ? cleanEditorHtml(quill.getSemanticHTML())
        : cleanEditorHtml(quill.root.innerHTML);

    if (incoming === currentSemantic) {
      lastValueRef.current = incoming;
      return;
    }

    const prepared = plainTextToEditorHtml(incoming);
    if (!prepared) {
      quill.setText("", "silent");
    } else {
      quill.clipboard.dangerouslyPasteHTML(prepared, "silent");
    }
    lastValueRef.current = incoming;
  }, [value]);

  function insertImageIntoEditor(src: string, altText?: string) {
    const quill = quillRef.current;
    if (!quill) return;

    const range = savedRangeRef.current || quill.getSelection(true) || { index: quill.getLength(), length: 0 };
    const safeSrc = src.trim();
    quill.insertEmbed(range.index, "image", safeSrc, "user");
    if (altText?.trim()) {
      const imgs = quill.root.querySelectorAll(`img[src="${safeSrc.replace(/"/g, '\\"')}"]`);
      const targetImg = imgs[imgs.length - 1];
      if (targetImg) targetImg.setAttribute("alt", stripHtmlTags(altText));
    }
    quill.setSelection(range.index + 1, 0, "silent");

    const next = cleanEditorHtml(
      typeof quill.getSemanticHTML === "function" ? quill.getSemanticHTML() : quill.root.innerHTML
    );
    lastValueRef.current = next;
    onChangeRef.current(next);
    setImageModalOpen(false);
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    setImageError("");
    try {
      const fd = new FormData();
      fd.append("image", file);
      const res = await apiFetch<{ path?: string; url?: string }>("/admin/media/upload", {
        method: "POST",
        authRole: "admin",
        body: fd,
      });
      const resolvedUrl = res.data?.url || (res.data?.path ? assetUrl(res.data.path) : "");
      if (!resolvedUrl) {
        throw new Error("Server did not return an image URL.");
      }
      insertImageIntoEditor(resolvedUrl, imageAlt || file.name.replace(/\.[^.]+$/, ""));
    } catch (err) {
      setImageError(err instanceof Error ? err.message : "Image upload failed.");
    } finally {
      setUploadingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  function handleUrlInsert(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = imageUrl.trim();
    if (!cleaned) {
      setImageError("Please enter an image URL.");
      return;
    }
    if (!/^(https?:\/\/|\/)/i.test(cleaned)) {
      setImageError("Image URL must start with http://, https://, or /.");
      return;
    }
    insertImageIntoEditor(cleaned, imageAlt);
  }

  return (
    <div className="innova-quill-wrapper">
      <div ref={hostRef} />

      {imageModalOpen && (
        <div
          className="modal d-block"
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          style={{ backgroundColor: "rgba(15, 23, 42, 0.5)" }}
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow border-0">
              <div className="modal-header">
                <h5 className="modal-title fs-6 fw-semibold mb-0">Insert Image</h5>
                <button
                  type="button"
                  className="btn-close"
                  aria-label="Close"
                  onClick={() => setImageModalOpen(false)}
                />
              </div>
              <div className="modal-body">
                <ul className="nav nav-tabs mb-3">
                  <li className="nav-item">
                    <button
                      type="button"
                      className={`nav-link py-1 px-3 ${imageTab === "upload" ? "active" : ""}`}
                      onClick={() => {
                        setImageTab("upload");
                        setImageError("");
                      }}
                    >
                      Upload File
                    </button>
                  </li>
                  <li className="nav-item">
                    <button
                      type="button"
                      className={`nav-link py-1 px-3 ${imageTab === "url" ? "active" : ""}`}
                      onClick={() => {
                        setImageTab("url");
                        setImageError("");
                      }}
                    >
                      Image URL
                    </button>
                  </li>
                </ul>

                {imageError && <div className="alert alert-danger py-2 small mb-3">{imageError}</div>}

                <div className="mb-3">
                  <label className="form-label small fw-semibold">Alt Text (optional)</label>
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    placeholder="Image description"
                    value={imageAlt}
                    onChange={(e) => setImageAlt(e.target.value)}
                  />
                </div>

                {imageTab === "upload" ? (
                  <div>
                    <label className="form-label small fw-semibold">Select Image (JPG, PNG, GIF, WebP up to 5MB)</label>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/gif,image/webp"
                      className="form-control form-control-sm"
                      disabled={uploadingImage}
                      onChange={handleFileUpload}
                    />
                    {uploadingImage && (
                      <div className="text-primary small mt-2">Uploading image...</div>
                    )}
                  </div>
                ) : (
                  <div>
                    <label className="form-label small fw-semibold">Image URL</label>
                    <input
                      type="url"
                      className="form-control form-control-sm"
                      placeholder="https://example.com/image.jpg"
                      value={imageUrl}
                      onChange={(e) => setImageUrl(e.target.value)}
                    />
                    <div className="mt-3 d-flex justify-content-end gap-2">
                      <button
                        type="button"
                        className="btn btn-sm btn-secondary"
                        onClick={() => setImageModalOpen(false)}
                      >
                        Cancel
                      </button>
                      <button type="button" className="btn btn-sm btn-primary" onClick={handleUrlInsert}>
                        Insert Image
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
