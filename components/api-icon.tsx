import {
  Activity,
  Bot,
  Camera,
  Download,
  Facebook,
  Film,
  Flame,
  Image as ImageIcon,
  Instagram,
  Link2,
  Mail,
  MessageSquareText,
  Music,
  Search,
  Sparkles,
  Youtube,
} from "lucide-react";

const icons: Record<string, typeof Bot> = {
  "chatgpt-4o": MessageSquareText,
  "youtube-search": Youtube,
  "pinterest-search": Search,
  "media-downloader": Download,
  "youtube-download": Youtube,
  "tiktok-download": Music,
  "spotify-download": Music,
  "instagram-download": Instagram,
  "facebook-download": Facebook,
  "url-shortener": Link2,
  "website-screenshot": Camera,
  "temp-mail": Mail,
  "uptime-robot": Activity,
  "instagram-profile": Instagram,
  "xnxx-search": Search,
  "xnxx-download": Film,
  "xvideos-search": Search,
  "xvideos-download": Flame,
  "random-nsfw-video": Film,
  "random-nsfw-image": ImageIcon,
};

export function ApiIcon({
  slug,
  size = 16,
  className,
}: {
  slug: string;
  size?: number;
  className?: string;
}) {
  const Icon = icons[slug] ?? Sparkles;
  return <Icon size={size} className={className} />;
}
