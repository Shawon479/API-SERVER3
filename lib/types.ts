export type Profile = {
  id: string;
  email: string;
  full_name: string | null;
  company: string | null;
  billing_email: string | null;
  role: "user" | "admin";
  plan: string;
  status: "active" | "suspended" | "past_due";
  daily_limit: number;
  rate_limit_per_min: number;
  email_verified: boolean;
  /** Manual grant for the private 18+ endpoint catalog. */
  adult_access: boolean;
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
  last_seen_at: string | null;
};

export type ApiKeyRow = {
  id: string;
  user_id: string;
  name: string;
  key_prefix: string;
  last_four: string;
  created_at: string;
  last_used_at: string | null;
  revoked_at: string | null;
};

export type Subscription = {
  id: string;
  user_id: string;
  plan: string;
  status: "active" | "trialing" | "past_due" | "canceled" | "paused";
  price_cents: number;
  billing_cycle: "monthly" | "yearly";
  current_period_start: string;
  current_period_end: string;
  cancel_at_period_end: boolean;
  created_at: string;
  updated_at: string;
};

export type UsageLog = {
  id: number;
  request_id: string;
  user_id: string;
  key_id: string | null;
  endpoint: string;
  method: string;
  status_code: number;
  latency_ms: number;
  ip_hash: string | null;
  user_agent: string | null;
  error_code: string | null;
  created_at: string;
};

export type ApiSetting = {
  slug: string;
  name: string;
  category: "ai" | "search" | "media" | "tools" | "social" | "adult";
  description: string;
  enabled: boolean;
  per_minute_limit: number;
  display_order: number;
  updated_at: string;
};

export type PlatformSettings = {
  id: boolean;
  default_daily_limit: number;
  default_rate_limit_per_min: number;
  global_api_rpm: number;
  global_ip_rpm: number;
  maintenance_mode: boolean;
  signup_enabled: boolean;
  adult_enabled: boolean;
  announcement: string;
  support_email: string;
  smtp_host: string;
  smtp_port: number;
  smtp_secure: boolean;
  smtp_user: string;
  smtp_from_name: string;
  smtp_from_email: string;
  mail_verification_enabled: boolean;
  verification_method: "otp" | "link";
  updated_at: string;
};

export type Invoice = {
  id: string;
  number: string;
  user_id: string;
  amount_cents: number;
  currency: string;
  status: "paid" | "open" | "void" | "refunded";
  plan: string | null;
  description: string;
  period_start: string | null;
  period_end: string | null;
  created_at: string;
  paid_at: string | null;
};

export type BillingRequest = {
  id: string;
  user_id: string;
  requested_plan: string;
  message: string;
  status: "pending" | "contacted" | "approved" | "declined";
  created_at: string;
  resolved_at: string | null;
};

export type PlanRow = {
  id: string;
  name: string;
  price_cents: number;
  daily_requests: number;
  rate_limit_per_min: number;
  description: string;
  features: unknown;
  active: boolean;
  display_order: number;
  created_at: string;
};

export type AdminAuditLog = {
  id: number;
  admin_id: string | null;
  admin_email: string;
  action: string;
  target_type: string | null;
  target_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
};

export type UsageDay = {
  day: string;
  request_count: number;
  error_count: number;
  total_latency_ms: number;
};
