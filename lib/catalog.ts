export type ApiCategory = "ai" | "search" | "media" | "tools" | "social" | "adult";

export type ApiMethod = "GET" | "POST";

export type ApiParam = {
  name: string;
  label: string;
  placeholder: string;
  type: "text" | "url" | "number";
  required: boolean;
};

export type CatalogEndpoint = {
  slug: string;
  name: string;
  category: ApiCategory;
  tagline: string;
  description: string;
  method: ApiMethod;
  params: ApiParam[];
  exampleValues: Record<string, string>;
  sampleResponse: Record<string, unknown>;
  badge?: string;
  /** Adult endpoints require the standalone 18+ access permission. */
  adult?: boolean;
  /** Content type of the raw response body when an endpoint returns binary media. */
  responseType?: string;
};

export const CATEGORY_META: Record<
  ApiCategory,
  { label: string; description: string }
> = {
  ai: {
    label: "AI Models",
    description: "Frontier language models behind one clean interface.",
  },
  search: {
    label: "Search",
    description: "Search YouTube, Pinterest and more without scraping.",
  },
  media: {
    label: "Media & Downloads",
    description: "Resolve video, audio and image links into download-ready data.",
  },
  tools: {
    label: "Tools & Utilities",
    description: "Short links, screenshots and uptime monitoring on demand.",
  },
  social: {
    label: "Social",
    description: "Public profile data without the scraping headache.",
  },
  adult: {
    label: "18+ Adult",
    description: "Private NSFW endpoints. Requires 18+ access granted by the platform.",
  },
};

export const CATEGORY_ORDER: ApiCategory[] = [
  "ai",
  "search",
  "media",
  "tools",
  "social",
  "adult",
];

export const ADULT_CATEGORY = "adult";

const textParam = (name: string, label: string, placeholder: string): ApiParam => ({
  name,
  label,
  placeholder,
  type: "text",
  required: true,
});

const urlParam = (name: string, label: string, placeholder: string): ApiParam => ({
  name,
  label,
  placeholder,
  type: "url",
  required: true,
});

export const API_CATALOG: CatalogEndpoint[] = [
  {
    slug: "chatgpt-4o",
    name: "ChatGPT 4o",
    category: "ai",
    tagline: "Fast, capable, everywhere.",
    description:
      "OpenAI's GPT-4o for general chat, writing, analysis and everyday reasoning.",
    method: "GET",
    params: [textParam("text", "Prompt", "How are you today?")],
    exampleValues: { text: "How are you?" },
    badge: "Popular",
    sampleResponse: {
      credit: "Shawon",
      response: "I'm doing well, thanks for asking! How can I help you today?",
    },
  },
  {
    slug: "youtube-search",
    name: "YouTube Search",
    category: "search",
    tagline: "Find any video by keyword.",
    description:
      "Search YouTube and receive video titles, channels, thumbnails and links as clean JSON.",
    method: "GET",
    params: [textParam("q", "Search query", "Aadat")],
    exampleValues: { q: "Aadat" },
    sampleResponse: {
      credit: "Shawon",
      results: [
        {
          title: "Aadat",
          channel: "Example Music",
          url: "https://www.youtube.com/watch?v=example",
        },
      ],
    },
  },
  {
    slug: "pinterest-search",
    name: "Pinterest Search",
    category: "search",
    tagline: "Pins, boards and inspiration.",
    description:
      "Search Pinterest for pins by keyword and get image, title and source links.",
    method: "GET",
    params: [textParam("q", "Search query", "Meow")],
    exampleValues: { q: "Meow" },
    sampleResponse: {
      credit: "Shawon",
      results: [
        { title: "Cute cats", image: "https://i.pinimg.com/example.jpg", link: "https://pin.it/example" },
      ],
    },
  },
  {
    slug: "media-downloader",
    name: "Universal Media Downloader",
    category: "media",
    tagline: "One endpoint. Every link.",
    description:
      "Resolve media from video and social links and receive download-ready data.",
    method: "GET",
    params: [urlParam("url", "Media URL", "https://youtu.be/xLJ8kdlhWrw")],
    exampleValues: { url: "https://youtu.be/xLJ8kdlhWrw" },
    sampleResponse: {
      credit: "Shawon",
      success: true,
      title: "Example video",
      download_url: "https://cdn.example.com/media.mp4",
    },
  },
  {
    slug: "youtube-download",
    name: "YouTube Downloader",
    category: "media",
    tagline: "Video and audio, direct.",
    description:
      "Turn a YouTube link into direct video and audio streams, with quality variants, thumbnails and duration metadata.",
    method: "GET",
    params: [urlParam("url", "YouTube URL", "https://youtu.be/xLJ8kdlhWrw")],
    exampleValues: { url: "https://youtu.be/xLJ8kdlhWrw" },
    badge: "New",
    sampleResponse: {
      credit: "Shawon",
      status: true,
      statusCode: 200,
      data: {
        id: "xLJ8kdlhWrw",
        title: "Example YouTube video",
        author: "Example channel",
        site: "YouTube",
        medias: [
          {
            media_type: "video",
            preview_url: "https://i.ytimg.com/vi/xLJ8kdlhWrw/hqdefault.jpg",
            duration: 724,
            variants: [
              {
                quality_label: "480p",
                fps: 25,
                video_url: "https://cdn.example.com/video.mp4",
                audio_url: "https://cdn.example.com/audio.m4a",
              },
            ],
          },
          {
            media_type: "audio",
            resource_url: "https://cdn.example.com/audio.m4a",
            duration: 724,
          },
        ],
      },
    },
  },
  {
    slug: "tiktok-download",
    name: "TikTok Downloader",
    category: "media",
    tagline: "No watermark. Full quality.",
    description:
      "Turn a TikTok video URL into direct video and audio download links.",
    method: "GET",
    params: [
      urlParam(
        "url",
        "TikTok URL",
        "https://www.tiktok.com/@scout2015/video/6718335390845095173",
      ),
    ],
    exampleValues: {
      url: "https://www.tiktok.com/@scout2015/video/6718335390845095173",
    },
    sampleResponse: {
      credit: "Shawon",
      title: "Example TikTok",
      video: "https://cdn.example.com/tiktok.mp4",
      audio: "https://cdn.example.com/tiktok.mp3",
    },
  },
  {
    slug: "spotify-download",
    name: "Spotify Downloader",
    category: "media",
    tagline: "Tracks and videos, resolved.",
    description:
      "Fetch downloadable media for a Spotify track link.",
    method: "GET",
    params: [
      urlParam(
        "url",
        "Spotify track URL",
        "https://open.spotify.com/track/1feANd8EfcDP5UqSvbheM3",
      ),
    ],
    exampleValues: {
      url: "https://open.spotify.com/track/1feANd8EfcDP5UqSvbheM3",
    },
    sampleResponse: {
      credit: "Shawon",
      title: "Example track",
      artist: "Example artist",
      download_url: "https://cdn.example.com/track.mp3",
    },
  },
  {
    slug: "instagram-download",
    name: "Instagram Downloader",
    category: "media",
    tagline: "Reels, posts and photos.",
    description:
      "Resolve public Instagram post or reel links into direct media URLs.",
    method: "GET",
    params: [
      urlParam(
        "url",
        "Instagram URL",
        "https://www.instagram.com/reel/DfdGzIVyhfq/",
      ),
    ],
    exampleValues: { url: "https://www.instagram.com/reel/DfdGzIVyhfq/" },
    sampleResponse: {
      credit: "Shawon",
      media: [
        { type: "video", url: "https://cdn.example.com/reel.mp4" },
      ],
    },
  },
  {
    slug: "facebook-download",
    name: "Facebook Downloader",
    category: "media",
    tagline: "Save public video posts.",
    description:
      "Resolve a public Facebook video or reel link into download-ready media.",
    method: "GET",
    params: [
      urlParam("url", "Facebook URL", "https://www.facebook.com/share/v/1DDRfPpgJA/"),
    ],
    exampleValues: { url: "https://www.facebook.com/share/v/1DDRfPpgJA/" },
    sampleResponse: {
      credit: "Shawon",
      title: "Example Facebook video",
      download_url: "https://cdn.example.com/facebook.mp4",
    },
  },
  {
    slug: "url-shortener",
    name: "URL Shortener",
    category: "tools",
    tagline: "Long links, short names.",
    description:
      "Create a short link with an optional custom slug for campaigns and sharing.",
    method: "GET",
    params: [
      urlParam("url", "Destination URL", "https://example.com/a/very/long/link"),
      {
        name: "custom_name",
        label: "Custom name (optional)",
        placeholder: "hello",
        type: "text",
        required: false,
      },
    ],
    exampleValues: { url: "https://example.com/a/very/long/link", custom_name: "hello" },
    sampleResponse: {
      credit: "Shawon",
      short_url: "https://short.example/hello",
      long_url: "https://example.com/a/very/long/link",
    },
  },
  {
    slug: "website-screenshot",
    name: "Website Screenshot",
    category: "tools",
    tagline: "See any page instantly.",
    description:
      "Capture a screenshot of any public website. The screenshot image is returned directly in the response body as an image (PNG or JPEG).",
    method: "GET",
    params: [urlParam("url", "Website URL", "https://example.com")],
    exampleValues: { url: "https://example.com" },
    responseType: "image/*",
    sampleResponse: {
      credit: "Shawon",
      content_type: "image/jpeg",
      note: "Raw screenshot bytes. Read the body as a blob; the credit is also sent in the x-credit header.",
    },
  },
  {
    slug: "temp-mail",
    name: "Temp Mail",
    category: "tools",
    tagline: "Disposable inbox, zero setup.",
    description:
      "Create a temporary email address, list its inbox or read a full message. action=create returns an email and a session token; pass that token back with action=inbox or action=read. Mail.tm is used first with an automatic Guerrilla Mail fallback.",
    method: "GET",
    params: [
      {
        name: "action",
        label: "Action: create, inbox or read (default create)",
        placeholder: "create",
        type: "text",
        required: false,
      },
      {
        name: "session",
        label: "Session token returned by action=create",
        placeholder: "eyJwcm92aWRlciI6Im1haWx0bSIs…",
        type: "text",
        required: false,
      },
      {
        name: "message_id",
        label: "Message ID for action=read",
        placeholder: "668a13ff…",
        type: "text",
        required: false,
      },
    ],
    exampleValues: { action: "create" },
    badge: "New",
    sampleResponse: {
      credit: "Shawon",
      success: true,
      provider: "mailtm",
      email: "user12345@euploading.com",
      session: "eyJwcm92aWRlciI6Im1haWx0bSIsImVtYWlsIjoi…",
    },
  },
  {
    slug: "uptime-robot",
    name: "Uptime Monitor",
    category: "tools",
    tagline: "Create monitors in one call.",
    description:
      "Create an uptime monitor for any URL with a check interval. POST JSON with a name, URL and interval.",
    method: "POST",
    params: [
      textParam("name", "Monitor name", "Python Flask Microservice"),
      urlParam("url", "Monitored URL", "https://my-service.onrender.com"),
      {
        name: "interval",
        label: "Interval (minutes)",
        placeholder: "5",
        type: "number",
        required: true,
      },
    ],
    exampleValues: {
      name: "Python Flask Microservice",
      url: "https://my-service.onrender.com",
      interval: "5",
    },
    sampleResponse: {
      credit: "Shawon",
      id: "mon_example",
      name: "Python Flask Microservice",
      status: "up",
      interval: 5,
    },
  },
  {
    slug: "instagram-profile",
    name: "Instagram Profile Info",
    category: "social",
    tagline: "Public profile data.",
    description:
      "Fetch public Instagram profile information by username, including stats and bio.",
    method: "GET",
    params: [textParam("username", "Username", "zuck")],
    exampleValues: { username: "zuck" },
    sampleResponse: {
      credit: "Shawon",
      username: "zuck",
      full_name: "Mark Zuckerberg",
      followers: 0,
      following: 0,
      bio: "Public profile data",
    },
  },
  {
    slug: "xnxx-search",
    name: "XNXX Search",
    category: "adult",
    tagline: "18+ search results.",
    description:
      "Search XNXX and receive titles, thumbnails and video links. Requires 18+ access.",
    method: "GET",
    params: [textParam("query", "Search query", "Stepsister")],
    exampleValues: { query: "Stepsister" },
    adult: true,
    badge: "18+",
    sampleResponse: {
      credit: "Shawon",
      results: [
        { title: "Example result", url: "https://www.xnxx.com/video-example" },
      ],
    },
  },
  {
    slug: "xnxx-download",
    name: "XNXX Download",
    category: "adult",
    tagline: "18+ direct media links.",
    description:
      "Resolve an XNXX video page into direct download links. Requires 18+ access.",
    method: "GET",
    params: [urlParam("url", "XNXX video URL", "https://www.xnxx.com/video-example")],
    exampleValues: { url: "https://www.xnxx.com/video-example" },
    adult: true,
    badge: "18+",
    sampleResponse: {
      credit: "Shawon",
      title: "Example video",
      download_url: "https://cdn.example.com/xnxx.mp4",
    },
  },
  {
    slug: "xvideos-search",
    name: "XVideos Search",
    category: "adult",
    tagline: "18+ search results.",
    description:
      "Search XVideos and receive titles, thumbnails and video links. Requires 18+ access.",
    method: "GET",
    params: [textParam("query", "Search query", "Friend")],
    exampleValues: { query: "Friend" },
    adult: true,
    badge: "18+",
    sampleResponse: {
      credit: "Shawon",
      results: [
        { title: "Example result", url: "https://www.xvideos.com/video-example" },
      ],
    },
  },
  {
    slug: "xvideos-download",
    name: "XVideos Download",
    category: "adult",
    tagline: "18+ direct media links.",
    description:
      "Resolve an XVideos video page into direct download links. Requires 18+ access.",
    method: "GET",
    params: [urlParam("url", "XVideos URL", "https://www.xvideos.com/video-example")],
    exampleValues: { url: "https://www.xvideos.com/video-example" },
    adult: true,
    badge: "18+",
    sampleResponse: {
      credit: "Shawon",
      title: "Example video",
      download_url: "https://cdn.example.com/xvideos.mp4",
    },
  },
  {
    slug: "random-nsfw-video",
    name: "Random NSFW Video",
    category: "adult",
    tagline: "A random 18+ video.",
    description:
      "Receive one random adult video streamed directly as video/mp4. Requires 18+ access.",
    method: "GET",
    params: [],
    exampleValues: {},
    adult: true,
    badge: "18+",
    responseType: "video/mp4",
    sampleResponse: {
      credit: "Shawon",
      content_type: "video/mp4",
      note: "Raw MP4 bytes streamed in the response body; credit is also sent in the x-credit header.",
    },
  },
  {
    slug: "random-nsfw-image",
    name: "Random NSFW Image",
    category: "adult",
    tagline: "A random 18+ image.",
    description:
      "Receive one random adult image returned directly as image/jpeg. Requires 18+ access.",
    method: "GET",
    params: [],
    exampleValues: {},
    adult: true,
    badge: "18+",
    responseType: "image/jpeg",
    sampleResponse: {
      credit: "Shawon",
      content_type: "image/jpeg",
      note: "Raw image bytes. Read the body as a blob; credit is also sent in the x-credit header.",
    },
  },
];

export const API_MAP = Object.fromEntries(
  API_CATALOG.map((endpoint) => [endpoint.slug, endpoint]),
) as Record<string, CatalogEndpoint>;

export const PLANS = [
  {
    id: "free",
    name: "Free",
    price: 0,
    daily: 200,
    rpm: 30,
    description: "Everything you need to start building.",
    features: [
      "200 requests / day",
      "All standard APIs",
      "Multiple API keys",
      "Community support",
    ],
    featured: false,
  },
  {
    id: "starter",
    name: "Starter",
    price: 9,
    daily: 5000,
    rpm: 60,
    description: "For side projects that are picking up.",
    features: ["5,000 requests / day", "All standard APIs", "Higher rate limits", "Email support"],
    featured: false,
  },
  {
    id: "pro",
    name: "Pro",
    price: 29,
    daily: 25000,
    rpm: 150,
    description: "For production applications at scale.",
    features: ["25,000 requests / day", "Priority routing", "150 req / min", "Priority support"],
    featured: true,
  },
  {
    id: "scale",
    name: "Scale",
    price: 99,
    daily: 100000,
    rpm: 400,
    description: "Maximum throughput for high-volume teams.",
    features: ["100,000 requests / day", "Dedicated capacity", "400 req / min", "Dedicated support"],
    featured: false,
  },
] as const;

export const PLAN_MAP = Object.fromEntries(PLANS.map((plan) => [plan.id, plan]));

export function planName(plan: string | null | undefined) {
  if (!plan) return "Free";
  if (plan === ADULT_CATEGORY) return "18+ access";
  return PLAN_MAP[plan]?.name ?? plan.charAt(0).toUpperCase() + plan.slice(1);
}

/**
 * The 18+ catalog is gated by a standalone permission (not by a subscription
 * plan). Administrators always have access.
 */
export function canUseAdultApis(profile: { role: string; adult_access?: unknown }) {
  if (profile.role === "admin") return true;
  const value = profile.adult_access;
  return value === true || value === 1 || value === "1";
}
