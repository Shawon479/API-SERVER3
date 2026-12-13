import "server-only";

export type UpstreamConfig = {
  url: string;
  method: "GET" | "POST";
  /** Gateway parameter name → upstream query/body field name. */
  paramMap: Record<string, string>;
  timeoutMs: number;
  /** Optional server-side auth header (never exposed to clients). */
  headerName?: string;
  headerValue?: string;
};

export type UpstreamRequest = {
  url: string;
  method: "GET" | "POST";
  headers: Record<string, string>;
  body?: string;
};

const PREXZY = (process.env.UPSTREAM_BASE_URL || "https://prexzyapis.com").replace(/\/$/, "");

function prexzy(path: string) {
  return `${PREXZY}${path}`;
}

export function getUpstreamConfig(slug: string): UpstreamConfig | null {
  switch (slug) {
    case "chatgpt-4o":
      return {
        url: process.env.UPSTREAM_CHATGPT_URL ?? "",
        method: "GET",
        paramMap: { text: "text" },
        timeoutMs: 45_000,
      };
    case "youtube-search":
      return {
        url: process.env.UPSTREAM_YOUTUBE_URL || prexzy("/search/youtube"),
        method: "GET",
        paramMap: { q: "q" },
        timeoutMs: 45_000,
      };
    case "youtube-download":
      return {
        url: process.env.UPSTREAM_YOUTUBE_DL_URL || prexzy("/download/ytdlv3"),
        method: "GET",
        paramMap: { url: "url" },
        timeoutMs: 60_000,
      };
    case "pinterest-search":
      return {
        url: process.env.UPSTREAM_PINTEREST_URL || prexzy("/search/pinterest"),
        method: "GET",
        paramMap: { q: "q" },
        timeoutMs: 45_000,
      };
    case "media-downloader":
      return {
        url: process.env.UPSTREAM_MEDIA_URL || prexzy("/download/aio"),
        method: "GET",
        paramMap: { url: "url" },
        timeoutMs: 60_000,
      };
    case "tiktok-download":
      return {
        url: process.env.UPSTREAM_TIKTOK_URL || prexzy("/download/tiktokv2"),
        method: "GET",
        paramMap: { url: "url" },
        timeoutMs: 60_000,
      };
    case "spotify-download":
      return {
        url: process.env.UPSTREAM_SPOTIFY_URL || prexzy("/download/spotify"),
        method: "GET",
        paramMap: { url: "url" },
        timeoutMs: 60_000,
      };
    case "instagram-download":
      return {
        url: process.env.UPSTREAM_INSTAGRAM_DL_URL || prexzy("/download/igv2"),
        method: "GET",
        paramMap: { url: "url" },
        timeoutMs: 60_000,
      };
    case "facebook-download":
      return {
        url: process.env.UPSTREAM_FACEBOOK_URL || prexzy("/download/facebook"),
        method: "GET",
        paramMap: { url: "url" },
        timeoutMs: 60_000,
      };
    case "url-shortener":
      return {
        url: process.env.UPSTREAM_SHORTENER_URL || prexzy("/tools/tinube"),
        method: "GET",
        paramMap: { url: "url", custom_name: "custom_name" },
        timeoutMs: 30_000,
      };
    case "website-screenshot":
      return {
        url: process.env.UPSTREAM_SCREENSHOT_URL || prexzy("/ssweb/screenshotLayer"),
        method: "GET",
        paramMap: { url: "url" },
        timeoutMs: 60_000,
      };
    case "uptime-robot":
      return {
        url:
          process.env.UPTIME_ROBOT_URL ||
          "http://service-keeper-adv-2.onrender.com/api/v1/monitors",
        method: "POST",
        paramMap: { name: "name", url: "url", interval: "interval" },
        timeoutMs: 30_000,
        headerName: "x-api-key",
        // Server-side only. Override on the host with UPTIME_ROBOT_API_KEY.
        headerValue:
          process.env.UPTIME_ROBOT_API_KEY ||
          "sk_live_1c0e33a562bc1563f5a0f8f6e29186fc6ca42a5d35e67044",
      };
    case "instagram-profile":
      return {
        url: process.env.UPSTREAM_INSTAGRAM_URL ?? "",
        method: "GET",
        paramMap: { username: "username" },
        timeoutMs: 30_000,
      };

    case "xnxx-search":
      return {
        url: process.env.UPSTREAM_XNXX_SEARCH_URL || prexzy("/nsfw/xnxx-search"),
        method: "GET",
        paramMap: { query: "query" },
        timeoutMs: 45_000,
      };
    case "xnxx-download":
      return {
        url: process.env.UPSTREAM_XNXX_DL_URL || prexzy("/nsfw/xnxx-dl"),
        method: "GET",
        paramMap: { url: "url" },
        timeoutMs: 60_000,
      };
    case "xvideos-search":
      return {
        url: process.env.UPSTREAM_XVIDEOS_SEARCH_URL || prexzy("/nsfw/xvideos-search"),
        method: "GET",
        paramMap: { query: "query" },
        timeoutMs: 45_000,
      };
    case "xvideos-download":
      return {
        url: process.env.UPSTREAM_XVIDEOS_DL_URL || prexzy("/nsfw/xvideos-dl"),
        method: "GET",
        paramMap: { url: "url" },
        timeoutMs: 60_000,
      };
    case "random-nsfw-video":
      return {
        url: process.env.UPSTREAM_RANDOM_NSFW_VIDEO_URL || prexzy("/random/anhvideonsfw"),
        method: "GET",
        paramMap: {},
        timeoutMs: 45_000,
      };
    case "random-nsfw-image":
      return {
        url: process.env.UPSTREAM_RANDOM_NSFW_IMAGE_URL || prexzy("/random/anhnsfw"),
        method: "GET",
        paramMap: {},
        timeoutMs: 45_000,
      };
    default:
      return null;
  }
}

/**
 * Build the final upstream request. GET parameters become query strings;
 * POST parameters become a JSON body. Provider URLs are never returned to
 * the client — only this server-side module sees them.
 */
export function buildUpstreamRequest(
  config: UpstreamConfig,
  values: Record<string, string>,
): UpstreamRequest {
  if (!config.url) {
    throw new Error("UPSTREAM_NOT_CONFIGURED");
  }

  const target = new URL(config.url);
  const headers: Record<string, string> = {
    Accept: "application/json, text/plain, */*",
    "User-Agent": "Shawon-API/1.0",
  };

  if (config.headerName && config.headerValue) {
    headers[config.headerName] = config.headerValue;
  }

  const entries = Object.entries(config.paramMap)
    .map(([gatewayName, upstreamName]) => [upstreamName, values[gatewayName] ?? ""] as const)
    .filter(([, value]) => value !== "");

  if (config.method === "GET") {
    for (const [name, value] of entries) {
      target.searchParams.set(name, value);
    }
    return { url: target.toString(), method: "GET", headers };
  }

  const body: Record<string, string | number> = {};
  for (const [name, value] of entries) {
    body[name] = name === "interval" && /^\d+$/.test(value) ? Number(value) : value;
  }
  headers["Content-Type"] = "application/json";
  return {
    url: target.toString(),
    method: "POST",
    headers,
    body: JSON.stringify(body),
  };
}

export function isUpstreamConfigured(slug: string) {
  // Temp mail uses built-in public providers (Mail.tm / Guerrilla Mail).
  if (slug === "temp-mail") return true;
  return Boolean(getUpstreamConfig(slug)?.url);
}
