"use client";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faCertificate,
  faClipboardCheck,
  faLaptopCode,
  faHeadset,
  faAward,
  type IconDefinition,
} from "@fortawesome/free-solid-svg-icons";
import { assetUrl } from "@/lib/api";

export interface AccreditationItem {
  id: number;
  name_en: string;
  name_bn: string;
  label_en: string;
  label_bn: string;
  description_bn?: string | null;
  identifier?: string | null;
  credential_type?: string | null;
  recognized_by?: string | null;
  icon?: string | null;
  logo?: string | null;
  external_url?: string | null;
  sort_order?: number;
  is_active?: boolean | number;
}

const ICON_MAP: Record<string, IconDefinition> = {
  "fa-certificate": faCertificate,
  "fa-clipboard-check": faClipboardCheck,
  "fa-laptop-code": faLaptopCode,
  "fa-headset": faHeadset,
};

function resolveIcon(iconName?: string | null): IconDefinition {
  const key = String(iconName || "")
    .trim()
    .toLowerCase()
    .replace(/^fa-(solid|regular|brands)\s+/, "")
    .replace(/^fas\s+/, "");
  return ICON_MAP[key] || faAward;
}

const DEFAULT_FALLBACK_ITEMS: AccreditationItem[] = [
  {
    id: 1,
    name_en: "NSDA Approved Skills Training Provider (STP)",
    name_bn: "NSDA অনুমোদিত স্কিলস ট্রেনিং প্রোভাইডার (STP)",
    label_en: "NSDA Approved STP",
    label_bn: "NSDA অনুমোদিত STP",
    description_bn: "সরকারি দক্ষতা প্রশিক্ষণের অনুমোদিত প্রতিষ্ঠান",
    identifier: "STP-NOA-002119",
    credential_type: "credential",
    recognized_by: "National Skills Development Authority (NSDA)",
    icon: "fa-certificate",
  },
  {
    id: 2,
    name_en: "NSDA Assessment Center",
    name_bn: "NSDA অ্যাসেসমেন্ট সেন্টার",
    label_en: "NSDA Assessment Center",
    label_bn: "NSDA অ্যাসেসমেন্ট সেন্টার",
    description_bn: "NSDA লেভেল মূল্যায়ন ও সার্টিফিকেশন কেন্দ্র",
    credential_type: "credential",
    recognized_by: "National Skills Development Authority (NSDA)",
    icon: "fa-clipboard-check",
  },
  {
    id: 3,
    name_en: "Bangladesh Association of Software and Information Services (BASIS)",
    name_bn: "বাংলাদেশ অ্যাসোসিয়েশন অব সফটওয়্যার অ্যান্ড ইনফরমেশন সার্ভিসেস (BASIS)",
    label_en: "BASIS Member",
    label_bn: "BASIS সদস্য",
    description_bn: "বাংলাদেশের সফটওয়্যার ও আইটি শিল্পের জাতীয় সংগঠনের সদস্য",
    credential_type: "membership",
    recognized_by: "BASIS",
    icon: "fa-laptop-code",
  },
  {
    id: 4,
    name_en: "Bangladesh Association of Contact Center & Outsourcing (BACCO)",
    name_bn: "বাংলাদেশ অ্যাসোসিয়েশন অব কন্টাক্ট সেন্টার অ্যান্ড আউটসোর্সিং (BACCO)",
    label_en: "BACCO Member",
    label_bn: "BACCO সদস্য",
    description_bn: "কন্টাক্ট সেন্টার ও আউটসোর্সিং শিল্পের জাতীয় সংগঠনের সদস্য",
    credential_type: "membership",
    recognized_by: "BACCO",
    icon: "fa-headset",
  },
];

export const ABOUT_ACCREDITATIONS_PARAGRAPH_BN =
  "ইনোভা কম্পিউটারস বিডি জাতীয় দক্ষতা উন্নয়ন কর্তৃপক্ষ (NSDA) অনুমোদিত স্কিলস ট্রেনিং প্রোভাইডার (STP) ও অ্যাসেসমেন্ট সেন্টার। এখানে NSDA লেভেলভিত্তিক কোর্সে প্রশিক্ষণ ও মূল্যায়ন সম্পন্ন করে সরকারি সার্টিফিকেট অর্জন করা যায়। প্রতিষ্ঠানটি বাংলাদেশ অ্যাসোসিয়েশন অব সফটওয়্যার অ্যান্ড ইনফরমেশন সার্ভিসেস (BASIS) এবং বাংলাদেশ অ্যাসোসিয়েশন অব কন্টাক্ট সেন্টার অ্যান্ড আউটসোর্সিং (BACCO)-এর সদস্য।";

export const FOOTER_CREDENTIAL_LINE =
  "NSDA Approved STP & Assessment Center · BASIS Member · BACCO Member";

export const ADMISSION_TRUST_LINE =
  "NSDA Approved STP & Assessment Center — সরকারি সার্টিফিকেটসহ প্রশিক্ষণ";

export const CERT_VERIFY_TRUST_LINE =
  "NSDA Assessment Center — আপনার সার্টিফিকেট যাচাই করুন";

function normalizeItems(items?: AccreditationItem[] | null): AccreditationItem[] {
  if (Array.isArray(items) && items.length > 0) {
    return items.filter((it) => it && it.is_active !== false && it.is_active !== 0);
  }
  return DEFAULT_FALLBACK_ITEMS;
}

function BadgeVisual({ item, size = 40 }: { item: AccreditationItem; size?: number }) {
  if (item.logo) {
    return (
      <img
        src={assetUrl(item.logo)}
        alt={item.label_en || item.name_en}
        width={size}
        height={size}
        style={{ width: size, height: size, objectFit: "contain", flexShrink: 0 }}
      />
    );
  }
  return (
    <span
      className="accred-icon-chip"
      style={{
        width: size,
        height: size,
        borderRadius: 12,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
      }}
      aria-hidden="true"
    >
      <FontAwesomeIcon icon={resolveIcon(item.icon)} style={{ width: Math.round(size * 0.45), height: Math.round(size * 0.45) }} />
    </span>
  );
}

/**
 * Homepage Trust Bar directly under the hero.
 * 4 badges in 4-col desktop / 2×2 grid on 390px mobile, Light + Dark mode, zero CLS.
 */
export function AccreditationsTrustBar({ items }: { items?: AccreditationItem[] | null }) {
  const list = normalizeItems(items);
  return (
    <section
      className="accred-trust-bar-section"
      aria-label="Accreditations and Memberships"
      data-section="accreditations-trust-bar"
    >
      <style>{`
        .accred-trust-bar-section {
          padding: 20px 0 12px;
          position: relative;
          z-index: 2;
        }
        .accred-trust-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 12px;
        }
        .accred-trust-card {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 14px 16px;
          min-height: 74px;
          border-radius: 14px;
          background: rgba(255, 255, 255, 0.92);
          border: 1px solid rgba(46, 124, 246, 0.16);
          box-shadow: 0 6px 20px rgba(15, 23, 42, 0.05);
          text-decoration: none;
          transition: transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease;
        }
        .accred-trust-card:hover {
          transform: translateY(-2px);
          border-color: rgba(46, 124, 246, 0.4);
          box-shadow: 0 10px 26px rgba(46, 124, 246, 0.12);
        }
        .accred-icon-chip {
          background: rgba(46, 124, 246, 0.1);
          color: #1d5fd6;
        }
        .accred-bn {
          font-family: var(--font-hind), "Hind Siliguri", sans-serif;
          font-size: 14.5px;
          font-weight: 700;
          line-height: 1.35;
          color: #0f172a;
        }
        .accred-en {
          font-size: 11.5px;
          font-weight: 500;
          line-height: 1.3;
          color: #475569;
          margin-top: 2px;
        }
        html[data-theme="dark"] .accred-trust-card,
        html.dark .accred-trust-card {
          background: rgba(19, 28, 48, 0.88);
          border-color: rgba(120, 150, 220, 0.22);
          box-shadow: 0 8px 24px rgba(0, 0, 0, 0.28);
        }
        html[data-theme="dark"] .accred-icon-chip,
        html.dark .accred-icon-chip {
          background: rgba(76, 147, 255, 0.18);
          color: #7eb2ff;
        }
        html[data-theme="dark"] .accred-bn,
        html.dark .accred-bn {
          color: #f1f5f9;
        }
        html[data-theme="dark"] .accred-en,
        html.dark .accred-en {
          color: #cbd5e1;
        }
        @media (max-width: 991.98px) {
          .accred-trust-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
        @media (max-width: 480px) {
          .accred-trust-bar-section {
            padding: 16px 0 8px;
          }
          .accred-trust-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 10px;
          }
          .accred-trust-card {
            padding: 12px 10px;
            gap: 8px;
            min-height: 76px;
          }
          .accred-bn {
            font-size: 13px;
          }
          .accred-en {
            font-size: 10.5px;
          }
        }
      `}</style>
      <div className="container container--lg">
        <div className="accred-trust-grid">
          {list.map((item) => {
            const inner = (
              <>
                <BadgeVisual item={item} size={40} />
                <div style={{ minWidth: 0 }}>
                  <div className="accred-bn">{item.label_bn}</div>
                  <div className="accred-en">{item.label_en}</div>
                </div>
              </>
            );
            return item.external_url && /^https?:\/\//i.test(item.external_url) ? (
              <a
                key={item.id}
                href={item.external_url}
                target="_blank"
                rel="noopener noreferrer"
                className="accred-trust-card"
              >
                {inner}
              </a>
            ) : (
              <div key={item.id} className="accred-trust-card">
                {inner}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/**
 * Full About Page Accreditations & Memberships section.
 */
export function AccreditationsAboutSection({ items }: { items?: AccreditationItem[] | null }) {
  const list = normalizeItems(items);
  return (
    <section
      className="py-80 accred-about-section"
      aria-labelledby="accreditations-heading"
      data-section="accreditations-about"
    >
      <style>{`
        .accred-about-section {
          background: linear-gradient(180deg, rgba(238, 244, 255, 0.55) 0%, rgba(255, 255, 255, 0.9) 100%);
        }
        .accred-about-card {
          background: #ffffff;
          border: 1px solid rgba(46, 124, 246, 0.14);
          border-radius: 16px;
          padding: 24px;
          height: 100%;
          box-shadow: 0 8px 24px rgba(15, 23, 42, 0.05);
          display: flex;
          flex-direction: column;
          gap: 12px;
        }
        .accred-about-card .accred-icon-chip {
          background: rgba(46, 124, 246, 0.1);
          color: #1d5fd6;
        }
        .accred-about-title {
          font-size: 16px;
          font-weight: 700;
          color: #0f172a;
          margin: 0;
        }
        .accred-about-desc {
          font-family: var(--font-hind), "Hind Siliguri", sans-serif;
          font-size: 14px;
          line-height: 1.65;
          color: #475569;
          margin: 0;
        }
        html[data-theme="dark"] .accred-about-section,
        html.dark .accred-about-section {
          background: linear-gradient(180deg, rgba(15, 23, 42, 0.9) 0%, rgba(19, 28, 48, 0.92) 100%);
        }
        html[data-theme="dark"] .accred-about-card,
        html.dark .accred-about-card {
          background: rgba(19, 28, 48, 0.92);
          border-color: rgba(120, 150, 220, 0.22);
        }
        html[data-theme="dark"] .accred-about-card .accred-icon-chip,
        html.dark .accred-about-card .accred-icon-chip {
          background: rgba(76, 147, 255, 0.18);
          color: #7eb2ff;
        }
        html[data-theme="dark"] .accred-about-title,
        html.dark .accred-about-title {
          color: #f8fafc;
        }
        html[data-theme="dark"] .accred-about-desc,
        html.dark .accred-about-desc {
          color: #cbd5e1;
        }
      `}</style>
      <div className="container">
        <div className="text-center mx-auto mb-40" style={{ maxWidth: 820 }}>
          <h2 id="accreditations-heading" className="mb-12" style={{ fontSize: 30, fontWeight: 700 }}>
            স্বীকৃতি ও সদস্যপদ / Accreditations &amp; Memberships
          </h2>
          <p
            className="mb-0"
            style={{
              fontFamily: 'var(--font-hind), "Hind Siliguri", sans-serif',
              fontSize: 16,
              lineHeight: 1.75,
            }}
          >
            {ABOUT_ACCREDITATIONS_PARAGRAPH_BN}
          </p>
        </div>

        <div className="row gy-4">
          {list.map((item) => (
            <div key={item.id} className="col-lg-3 col-md-6">
              <div className="accred-about-card">
                <BadgeVisual item={item} size={48} />
                <h3 className="accred-about-title">{item.label_en}</h3>
                {item.description_bn && <p className="accred-about-desc">{item.description_bn}</p>}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/**
 * Compact one-line trust strip for Footer, Admission, and Certificate Verify pages.
 */
export function AccreditationTrustStrip({
  text,
  variant = "inline",
}: {
  text: string;
  variant?: "footer" | "inline";
}) {
  const isFooter = variant === "footer";
  return (
    <div
      className={isFooter ? "accred-footer-strip" : "accred-inline-trust"}
      data-testid={isFooter ? "footer-accreditation-strip" : "inline-accreditation-trust"}
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        flexWrap: "wrap",
        textAlign: "center",
        fontSize: isFooter ? 13 : 14,
        fontWeight: 600,
        padding: isFooter ? "10px 16px" : "12px 18px",
        marginBottom: isFooter ? 12 : 20,
        borderRadius: isFooter ? 10 : 12,
        background: isFooter ? "rgba(46, 124, 246, 0.08)" : "rgba(46, 124, 246, 0.09)",
        border: "1px solid rgba(46, 124, 246, 0.2)",
        color: "inherit",
        fontFamily: 'var(--font-hind), "Hind Siliguri", var(--font-jakarta), sans-serif',
      }}
    >
      <FontAwesomeIcon
        icon={faCertificate}
        style={{ width: 15, height: 15, color: "#2563eb", flexShrink: 0 }}
        aria-hidden="true"
      />
      <span>{text}</span>
    </div>
  );
}
