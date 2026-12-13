import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  KeyRound,
  ShieldCheck,
  Terminal,
  Zap,
} from "lucide-react";
import { Logo } from "@/components/logo";
import { ApiIcon } from "@/components/api-icon";
import {
  API_CATALOG,
  CATEGORY_META,
  CATEGORY_ORDER,
  PLANS,
} from "@/lib/catalog";
import { getPlatformSettings } from "@/lib/auth";

// Cached HTML with ISR: the landing page serves instantly from cache and
// refreshes at most every 60s. Saving platform settings in the admin panel
// calls revalidatePath("/"), so changes appear immediately.
export const revalidate = 60;

export default async function LandingPage() {
  const settings = await getPlatformSettings();
  const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://your-domain.com").replace(/\/$/, "");
  const displayBase = baseUrl.replace(/^https?:\/\//, "");
  const signupHref = settings.signup_enabled ? "/auth?mode=signup" : "/auth";

  return (
    <main className="landing">
      <nav className="marketing-nav">
        <div className="marketing-nav-inner">
          <Logo />
          <div className="marketing-links">
            <a href="#apis">APIs</a>
            <a href="#how">How it works</a>
            <a href="#pricing">Pricing</a>
            <Link href="/auth?next=/docs">Docs</Link>
          </div>
          <div className="marketing-actions">
            <Link href="/auth" className="btn btn-ghost btn-sm">
              Sign in
            </Link>
            <Link href={signupHref} className="btn btn-primary btn-sm">
              Get API key <ArrowRight />
            </Link>
          </div>
        </div>
      </nav>

      {settings.announcement && (
        <div
          style={{
            borderBottom: "1px solid var(--line)",
            background: "var(--accent-soft)",
            padding: "8px 20px",
            textAlign: "center",
            fontSize: 11,
            color: "var(--accent)",
          }}
        >
          {settings.announcement}
        </div>
      )}

      <section className="hero">
        <div className="hero-copy">
          <div className="hero-badge">
            <span className="badge-dot" />
            <strong>200 free requests</strong> every day. No card required.
          </div>
          <h1>
            One key.
            <br />
            Every model.
            <br />
            <em>Zero friction.</em>
          </h1>
          <p className="hero-sub">
            A single, dependable API for frontier AI, search, media extraction,
            utilities and public social data. Create a key, ship your idea, and watch
            every request in one focused dashboard.
          </p>
          <div className="hero-actions">
            <Link href={signupHref} className="btn btn-primary btn-lg">
              Start building free <ArrowRight />
            </Link>
            <Link href="/auth" className="btn btn-outline btn-lg">
              Sign in
            </Link>
          </div>
          <div className="hero-note">
            <span>
              <Check /> {API_CATALOG.length} production APIs
            </span>
            <span>
              <Check /> 200 requests / day
            </span>
            <span>
              <Check /> Cancel anytime
            </span>
          </div>
        </div>

        <div className="hero-visual" aria-hidden="true">
          <div className="hero-code">
            <div className="hero-code-head">
              <div className="hero-code-title">
                <Terminal size={12} /> request.sh
              </div>
              <span className="hero-code-status">200 OK · 412ms</span>
            </div>
            <div className="hero-code-body">
              <pre>
                <span className="code-muted">curl</span>{" "}
                <span className="code-str">&quot;https://{displayBase}/api/v1/chatgpt-4o?text=How+are+you%3F&quot;</span>{" \\\n"}
                {"  "}<span className="code-key">-H</span>{" "}
                <span className="code-str">&quot;x-api-key: sk_live_••••••••&quot;</span>
                {`\n\n`}
                <span className="code-muted"># one key · every endpoint · 200/day free</span>
              </pre>
            </div>
            <div className="hero-response">
              <div className="hero-response-label">RESPONSE · application/json</div>
              <p>
                &quot;I&apos;m doing well, thanks for asking! How can I help you today?&quot;
                <br />
                <span style={{ color: "var(--accent)" }}>&quot;credit&quot;: &quot;Shawon&quot;</span>
              </p>
            </div>
          </div>

          <div className="hero-float latency">
            <div className="float-label">Avg latency</div>
            <div className="float-value">
              412<span> ms</span>
            </div>
            <div className="float-latency">
              {[8, 13, 9, 16, 11, 18, 14, 20, 16, 22, 19, 23].map((height, index) => (
                <span key={index} style={{ height }} />
              ))}
            </div>
          </div>

          <div className="hero-float quota">
            <div className="float-label">Daily quota</div>
            <div className="float-value">
              24<span> / 200</span>
            </div>
            <div className="progress">
              <span style={{ width: "12%" }} />
            </div>
            <div className="float-label" style={{ marginTop: 7 }}>
              Resets at 00:00 UTC
            </div>
          </div>
        </div>
      </section>

      <div className="logo-row">
        <div className="logo-row-inner">
          <div className="logo-row-label">Available through one gateway</div>
          <div className="logo-models">
            {API_CATALOG.map((api) => (
              <span key={api.slug}>{api.name}</span>
            ))}
          </div>
        </div>
      </div>

      <section className="section" id="apis">
        <div className="section-head">
          <div className="section-eyebrow">The catalog</div>
          <h2>{API_CATALOG.length} APIs. One clean contract.</h2>
          <p>
            No SDKs to learn, no per-provider auth, no surprise changes. Send your
            key to a consistent endpoint and get JSON back.
          </p>
        </div>

        {CATEGORY_ORDER.filter((category) => category !== "adult").map((category) => {
          const endpoints = API_CATALOG.filter((api) => api.category === category);
          return (
            <div className="api-category" key={category}>
              <div className="api-category-head">
                <h3>{CATEGORY_META[category].label}</h3>
                <span>{CATEGORY_META[category].description}</span>
              </div>
              <div className="api-showcase-grid">
                {endpoints.map((api) => (
                  <Link href={`/auth?next=/docs%23${api.slug}`} className="api-showcase" key={api.slug}>
                    <span className="api-showcase-icon">
                      <ApiIcon slug={api.slug} />
                    </span>
                    <span className="api-showcase-body">
                      <span className="api-showcase-name">
                        {api.name}
                        {api.badge && <span className="badge accent">{api.badge}</span>}
                      </span>
                      <span className="api-showcase-desc">{api.tagline}</span>
                    </span>
                    <span className="api-showcase-arrow">
                      <ArrowUpRight />
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          );
        })}

        <div className="adult-notice">
          <span className="badge danger">18+</span>
          <div>
            <strong>Private adult catalog</strong>
            <p>
              Six NSFW search, download and random endpoints are available by permission.
              They are granted per account and can be enabled by the platform team.
            </p>
          </div>
          <Link href="/auth?mode=signup" className="btn btn-outline btn-sm">
            Request access
          </Link>
        </div>
      </section>

      <section className="section" id="how" style={{ paddingTop: 12 }}>
        <div className="section-head">
          <div className="section-eyebrow">How it works</div>
          <h2>From zero to a request in under a minute.</h2>
        </div>
        <div className="steps-grid">
          <div className="card step-card">
            <div className="step-num">01</div>
            <h3>Create your account</h3>
            <p>Sign up with email and password. Your workspace and free quota are ready immediately.</p>
          </div>
          <div className="card step-card">
            <div className="step-num">02</div>
            <h3>Generate an API key</h3>
            <p>Create up to 10 keys. Every key shares your account quota, so rotating credentials is painless.</p>
          </div>
          <div className="card step-card">
            <div className="step-num">03</div>
            <h3>Send your first request</h3>
            <p>Use the playground or drop the key into your stack. Usage and limits update in real time.</p>
          </div>
        </div>

        <div className="feature-strip">
          {[
            { icon: Zap, title: "200 requests / day", copy: "A real free tier, reset every day at 00:00 UTC." },
            { icon: ShieldCheck, title: "Rate limiting built in", copy: "Per-key, per-user and global controls protect the gateway." },
            { icon: KeyRound, title: "Secure by default", copy: "Keys are hashed at rest and shown only once." },
          ].map((feature) => (
            <div className="card card-pad" key={feature.title}>
              <div className="stat-icon accent" style={{ marginBottom: 14 }}>
                <feature.icon />
              </div>
              <div className="card-title" style={{ marginBottom: 5 }}>
                {feature.title}
              </div>
              <div className="hint" style={{ fontSize: 11.5, lineHeight: 1.6 }}>
                {feature.copy}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="section" id="pricing">
        <div className="section-head">
          <div className="section-eyebrow">Simple pricing</div>
          <h2>Start free. Scale when you mean it.</h2>
          <p>Every plan includes the full API catalog and multiple keys. You are only paying for more room to build.</p>
        </div>
        <div className="pricing-grid">
          {PLANS.map((plan) => (
            <div className={`card pricing-card${plan.featured ? " featured" : ""}`} key={plan.id}>
              <div className="pricing-name">{plan.name}</div>
              <div className="pricing-price">
                ${plan.price}
                {plan.price > 0 && <span> / month</span>}
                {plan.price === 0 && <span> forever</span>}
              </div>
              <div className="pricing-desc">{plan.description}</div>
              <ul className="pricing-features">
                {plan.features.map((feature) => (
                  <li key={feature}>
                    <Check /> {feature}
                  </li>
                ))}
              </ul>
              <Link
                href={signupHref}
                className={`btn${plan.featured ? " btn-primary" : ""}`}
              >
                {plan.price === 0 ? "Start free" : `Choose ${plan.name}`}
              </Link>
            </div>
          ))}
        </div>
      </section>

      <section className="cta-section">
        <div className="cta-card">
          <h2>Your next idea is one key away.</h2>
          <p>
            Join builders using a single API surface for AI, search, media and utility
            data. Your first 200 requests today are on us.
          </p>
          <div className="hero-actions">
            <Link href={signupHref} className="btn btn-primary btn-lg">
              Get your free API key <ArrowRight />
            </Link>
            <Link href="/auth" className="btn btn-outline btn-lg">
              Sign in
            </Link>
          </div>
        </div>
      </section>

      <footer className="footer">
        <div className="footer-inner">
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <Logo />
            <span>© {new Date().getFullYear()} Shawon API</span>
          </div>
          <div className="footer-links">
            <a href="#apis">APIs</a>
            <a href="#pricing">Pricing</a>
            <Link href="/auth?next=/docs">Documentation</Link>
            <Link href="/auth">Sign in</Link>
          </div>
        </div>
      </footer>
    </main>
  );
}
