import sanitizeHtml from "sanitize-html";

/** Allow-list for the Word-like editor (formatting only — no scripts, links, images or event handlers). */
export function cleanRich(html: string | null | undefined): string {
  return sanitizeHtml(html ?? "", {
    allowedTags: ["p", "div", "br", "b", "strong", "i", "em", "u", "s", "strike", "sub", "sup", "span", "font", "h1", "h2", "h3", "ul", "ol", "li",
      "blockquote", "table", "thead", "tbody", "tr", "th", "td", "hr"],
    allowedAttributes: { "*": ["style"], font: ["color", "size", "face"], td: ["colspan", "rowspan"], th: ["colspan", "rowspan"] },
    allowedStyles: { "*": {
      color: [/^#[0-9a-f]{3,8}$/i, /^rgb\([\d\s,.]+\)$/i], "background-color": [/^#[0-9a-f]{3,8}$/i, /^rgb\([\d\s,.]+\)$/i],
      "text-align": [/^(left|right|center|justify|start|end)$/], "font-size": [/^\d{1,2}(px|pt|em|rem|%)$/, /^(x-small|small|medium|large|x-large|xx-large)$/],
      "font-weight": [/^(bold|normal|\d{3})$/], "font-style": [/^(italic|normal)$/], "text-decoration": [/^[a-z\s-]+$/],
    } },
  });
}

/** Plain text preview of rich HTML. */
export function richText(html: string | null | undefined): string {
  return sanitizeHtml(html ?? "", { allowedTags: [], allowedAttributes: {} }).replace(/\s+/g, " ").trim();
}

/** Only accept PNG drawings produced by the drawing pad. */
export function cleanDrawing(v: string | null | undefined): string | null {
  if (!v || !v.startsWith("data:image/png;base64,") || v.length > 3_000_000) return null;
  return /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(v) ? v : null;
}
