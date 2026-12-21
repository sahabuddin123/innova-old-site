import sanitizeHtml from "sanitize-html";

const SANITIZE_OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "p",
    "br",
    "strong",
    "b",
    "em",
    "i",
    "u",
    "s",
    "strike",
    "del",
    "ul",
    "ol",
    "li",
    "blockquote",
    "pre",
    "code",
    "a",
    "img",
    "div",
    "span",
    "hr",
    "table",
    "thead",
    "tbody",
    "tr",
    "th",
    "td",
    "sub",
    "sup",
  ],
  allowedAttributes: {
    "*": ["class"],
    p: ["class", "style"],
    div: ["class", "style"],
    span: ["class", "style"],
    h1: ["class", "style"],
    h2: ["class", "style"],
    h3: ["class", "style"],
    h4: ["class", "style"],
    li: ["class", "style"],
    a: ["href", "name", "target", "rel", "class"],
    img: ["src", "alt", "title", "width", "height", "class"],
  },
  allowedStyles: {
    "*": {
      "text-align": [/^(left|right|center|justify)$/i],
      "padding-left": [/^\d+(?:\.\d+)?(?:px|em|rem)$/i],
    },
  },
  allowedSchemes: ["http", "https", "mailto", "tel"],
  allowedSchemesAppliedToAttributes: ["href", "src"],
  allowProtocolRelative: false,
  disallowedTagsMode: "discard",
  transformTags: {
    a: (tagName, attribs) => {
      const nextAttribs = { ...attribs };
      if (nextAttribs.target === "_blank") {
        nextAttribs.rel = "noopener noreferrer";
      }
      return { tagName, attribs: nextAttribs };
    },
  },
};

/**
 * Sanitize rich-text HTML before rendering on public pages (prevents script/event XSS
 * while keeping Quill headings, lists, alignment, indent, links, images, and Bangla text).
 */
export function sanitizeRichHtml(raw?: unknown): string {
  if (raw === null || raw === undefined) return "";
  const input = String(raw).trim();
  if (!input) return "";

  if (!/<[a-z][\s\S]*>/i.test(input)) {
    if (/\r?\n/.test(input)) {
      return plainTextToEditorHtml(input);
    }
    return sanitizeHtml(input, { allowedTags: [], allowedAttributes: {} });
  }

  return sanitizeHtml(input, SANITIZE_OPTIONS);
}

/**
 * Convert legacy plain-text descriptions to <p>-wrapped HTML without altering or
 * double-encoding content that already contains HTML tags or entities.
 */
export function plainTextToEditorHtml(raw?: unknown): string {
  if (raw === null || raw === undefined) return "";
  const text = String(raw).trim();
  if (!text) return "";

  if (/<\/?(?:p|div|h[1-6]|ul|ol|li|br|strong|em|b|i|u|s|strike|del|a|blockquote|pre|code|img|span|table|hr)\b[^>]*>/i.test(text)) {
    return text;
  }

  const escapePlain = (s: string) =>
    s
      .replace(/&(?!#?\w+;)/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

  return text
    .split(/\r?\n\r?\n+/)
    .map((para) => `<p>${escapePlain(para).replace(/\r?\n/g, "<br />")}</p>`)
    .join("");
}

/**
 * Strip HTML tags and collapse whitespace cleanly for plain-text titles and previews.
 */
export function stripHtmlTags(raw?: unknown): string {
  if (raw === null || raw === undefined) return "";
  const str = String(raw);
  if (!str) return "";
  const withoutTags = sanitizeHtml(str, { allowedTags: [], allowedAttributes: {} });
  return withoutTags
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Check whether an HTML string has visible text content or embedded images.
 */
export function hasRichTextContent(raw?: unknown): boolean {
  if (raw === null || raw === undefined) return false;
  const str = String(raw).trim();
  if (!str) return false;
  if (/<img\b[^>]*src\s*=/i.test(str)) return true;
  return stripHtmlTags(str).length > 0;
}
