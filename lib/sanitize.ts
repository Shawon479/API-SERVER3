import "server-only";

const CREDIT_KEY =
  /^(credits?|credit_.*|.*_credit|author|authors|creator|creators|maintainer|maintainers|powered_?by|api_?credit)$/i;

/**
 * Provider names that should never appear in a gateway response. Hostnames
 * from the configured upstreams are added automatically, so rotating a
 * provider does not require editing this file.
 */
const STATIC_MARKERS = [
  /prexzyapis\.com/gi,
  /prexzy\s*apis?/gi,
  /prexzy/gi,
  /service-keeper/gi,
];

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function upstreamMarkers() {
  const variables = [
    "UPSTREAM_CHATGPT_URL",
    "UPSTREAM_MEDIA_URL",
    "UPSTREAM_YOUTUBE_URL",
    "UPSTREAM_PINTEREST_URL",
    "UPSTREAM_TIKTOK_URL",
    "UPSTREAM_SPOTIFY_URL",
    "UPSTREAM_INSTAGRAM_DL_URL",
    "UPSTREAM_FACEBOOK_URL",
    "UPSTREAM_SHORTENER_URL",
    "UPSTREAM_SCREENSHOT_URL",
    "UPSTREAM_INSTAGRAM_URL",
    "UPSTREAM_XNXX_SEARCH_URL",
    "UPSTREAM_XNXX_DL_URL",
    "UPSTREAM_XVIDEOS_SEARCH_URL",
    "UPSTREAM_XVIDEOS_DL_URL",
    "UPSTREAM_RANDOM_NSFW_VIDEO_URL",
    "UPSTREAM_RANDOM_NSFW_IMAGE_URL",
    "UPTIME_ROBOT_URL",
  ];
  const markers = [...STATIC_MARKERS];
  const seen = new Set<string>();
  const ignoredLabels = new Set(["api", "www", "app", "apis", "vercel", "com", "net", "org"]);

  for (const variable of variables) {
    const raw = process.env[variable];
    if (!raw) continue;
    try {
      const host = new URL(raw).hostname.replace(/^www\./, "");
      if (!host) continue;
      if (!seen.has(host)) {
        markers.push(new RegExp(escapeRegExp(host), "gi"));
        seen.add(host);
      }
      const label = host.split(".")[0];
      if (label.length >= 5 && !ignoredLabels.has(label) && !seen.has(label)) {
        markers.push(new RegExp(escapeRegExp(label), "gi"));
        seen.add(label);
      }
    } catch {
      // Ignore malformed environment values; the request will fail safely.
    }
  }

  return markers;
}

const UPSTREAM_MARKERS = upstreamMarkers();

function cleanString(value: string) {
  let output = value;
  for (const marker of UPSTREAM_MARKERS) {
    output = output.replace(marker, "Shawon");
  }
  return output;
}

export function sanitizeUpstream(value: unknown): unknown {
  if (typeof value === "string") return cleanString(value);
  if (Array.isArray(value)) return value.map(sanitizeUpstream);

  if (value && typeof value === "object") {
    const output: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      if (CREDIT_KEY.test(key)) continue;
      output[key] = sanitizeUpstream(child);
    }
    return output;
  }

  return value;
}

export function normalizeApiPayload(upstream: unknown) {
  const sanitized = sanitizeUpstream(upstream);

  if (Array.isArray(sanitized)) {
    return { credit: "Shawon", data: sanitized };
  }

  if (sanitized && typeof sanitized === "object") {
    return { ...(sanitized as Record<string, unknown>), credit: "Shawon" };
  }

  return { credit: "Shawon", data: sanitized };
}
