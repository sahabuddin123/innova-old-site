"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { useLanguage } from "@/i18n/LanguageProvider";

const WHATSAPP_NUMBER = "8801867033550";

export default function WhatsAppChatWidget() {
  const pathname = usePathname();
  const { locale } = useLanguage();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");

  // Keep portal/admin mobile navigation clean without overlap
  if (pathname?.startsWith("/portal") || pathname?.startsWith("/admin")) {
    return null;
  }

  const quickTopics =
    locale === "en"
      ? [
          "Course fee & admission info",
          "Upcoming batch schedule",
          "Free seminar registration",
          "NSDA / BTEB certificate info",
        ]
      : [
          "কোর্স ফি ও ভর্তি তথ্য জানতে চাই",
          "নতুন ব্যাচের সময়সূচি জানতে চাই",
          "ফ্রি সেমিনারে অংশগ্রহণ করতে চাই",
          "NSDA / BTEB সার্টিফিকেট সম্পর্কে জানতে চাই",
        ];

  const handleSend = (textToSend?: string) => {
    const finalMsg =
      (textToSend ?? message).trim() ||
      (locale === "en"
        ? "Hello Innova Computers BD, I would like to know about your courses."
        : "আসসালামু আলাইকুম, আমি ইনোভা কম্পিউটার্স বিডি-র কোর্স সম্পর্কে জানতে চাই।");
    const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(finalMsg)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <div
      className="innova-wa-wrap"
      style={{
        position: "fixed",
        right: "20px",
        bottom: "22px",
        zIndex: 9990,
      }}
    >
      {open && (
        <div
          className="innova-lightbox-panel"
          style={{
            width: "min(350px, calc(100vw - 32px))",
            background: "#ffffff",
            borderRadius: "18px",
            boxShadow: "0 20px 50px rgba(15, 23, 42, 0.22)",
            border: "1px solid #e2e8f0",
            overflow: "hidden",
            marginBottom: "14px",
          }}
        >
          {/* Header */}
          <div
            style={{
              background: "linear-gradient(135deg, #075e54 0%, #128c7e 100%)",
              color: "#ffffff",
              padding: "14px 16px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "10px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <div
                style={{
                  width: "40px",
                  height: "40px",
                  borderRadius: "50%",
                  background: "rgba(255,255,255,0.18)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "22px",
                }}
              >
                <i className="ph-fill ph-whatsapp-logo"></i>
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: "15px", lineHeight: 1.2 }}>
                  Innova Support
                </div>
                <div style={{ fontSize: "12px", opacity: 0.9, display: "flex", alignItems: "center", gap: "5px" }}>
                  <span
                    style={{
                      width: "8px",
                      height: "8px",
                      borderRadius: "50%",
                      background: "#4ade80",
                      display: "inline-block",
                    }}
                  />
                  {locale === "en" ? "Online • Replies quickly" : "অনলাইন • দ্রুত উত্তর পাবেন"}
                </div>
              </div>
            </div>
            <button
              type="button"
              aria-label="Close WhatsApp chat"
              onClick={() => setOpen(false)}
              style={{
                width: "30px",
                height: "30px",
                borderRadius: "50%",
                border: "none",
                background: "rgba(255,255,255,0.16)",
                color: "#fff",
                fontSize: "18px",
                lineHeight: 1,
                cursor: "pointer",
              }}
            >
              ×
            </button>
          </div>

          {/* Chat Body */}
          <div
            style={{
              padding: "14px",
              background: "#f0f2f5",
            }}
          >
            <div
              style={{
                background: "#ffffff",
                padding: "10px 12px",
                borderRadius: "12px",
                borderTopLeftRadius: "4px",
                fontSize: "13.5px",
                color: "#1e293b",
                boxShadow: "0 1px 2px rgba(0,0,0,0.06)",
                marginBottom: "12px",
              }}
            >
              {locale === "en"
                ? "Hi! How can we help you today? Pick a topic or write your question below:"
                : "আসসালামু আলাইকুম! কীভাবে সাহায্য করতে পারি? নিচের যেকোনো বিষয়ে ক্লিক করুন অথবা আপনার প্রশ্ন লিখুন:"}
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginBottom: "12px" }}>
              {quickTopics.map((topic) => (
                <button
                  key={topic}
                  type="button"
                  onClick={() => handleSend(topic)}
                  style={{
                    border: "1px solid #cbd5e1",
                    background: "#ffffff",
                    color: "#0f172a",
                    borderRadius: "999px",
                    padding: "5px 10px",
                    fontSize: "12px",
                    cursor: "pointer",
                    textAlign: "left",
                  }}
                >
                  {topic}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSend();
              }}
              style={{ display: "flex", gap: "8px", alignItems: "center" }}
            >
              <input
                type="text"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={locale === "en" ? "Type your message..." : "আপনার মেসেজ লিখুন..."}
                style={{
                  flex: 1,
                  border: "1px solid #cbd5e1",
                  borderRadius: "999px",
                  padding: "9px 14px",
                  fontSize: "13px",
                  outline: "none",
                  background: "#ffffff",
                }}
              />
              <button
                type="submit"
                aria-label="Send WhatsApp message"
                style={{
                  width: "38px",
                  height: "38px",
                  borderRadius: "50%",
                  border: "none",
                  background: "#25d366",
                  color: "#ffffff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "18px",
                  cursor: "pointer",
                  flexShrink: 0,
                }}
              >
                <i className="ph-fill ph-paper-plane-tilt"></i>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Floating Toggle Button */}
      <div style={{ display: "flex", justifyContent: "flex-end" }}>
        <button
          type="button"
          className="innova-wa-btn"
          onClick={() => setOpen((prev) => !prev)}
          aria-label="WhatsApp Chat Support"
          style={{
            height: "56px",
            borderRadius: "999px",
            border: "none",
            background: "linear-gradient(135deg, #25d366 0%, #128c7e 100%)",
            color: "#ffffff",
            padding: open ? "0 18px" : "0 18px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "8px",
            boxShadow: "0 10px 28px rgba(18, 140, 126, 0.4)",
            cursor: "pointer",
            fontWeight: 600,
            fontSize: "14px",
          }}
        >
          <i className="ph-fill ph-whatsapp-logo" style={{ fontSize: "26px" }}></i>
          <span className="innova-wa-label">{locale === "en" ? "Chat with us" : "হোয়াটসঅ্যাপ"}</span>
        </button>
      </div>
    </div>
  );
}
