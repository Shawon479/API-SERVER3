"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Copy,
  Filter,
  KeyRound,
  Lock,
  Play,
  Search,
  ShieldCheck,
  Terminal,
  X,
} from "lucide-react";
import type { CatalogEndpoint } from "@/lib/catalog";
import { CATEGORY_META, CATEGORY_ORDER } from "@/lib/catalog";
import { CodeBlock, CopyButton } from "@/components/code-block";
import { ApiIcon } from "@/components/api-icon";

type DocsEndpoint = CatalogEndpoint & { enabled: boolean };

function exampleQuery(endpoint: DocsEndpoint) {
  const query = new URLSearchParams();
  for (const param of endpoint.params) {
    const value = endpoint.exampleValues[param.name];
    if (value) query.set(param.name, value);
  }
  return query.toString();
}

function exampleBody(endpoint: DocsEndpoint) {
  const body: Record<string, string | number> = {};
  for (const param of endpoint.params) {
    const value = endpoint.exampleValues[param.name];
    if (!value) continue;
    body[param.name] = param.type === "number" ? Number(value) : value;
  }
  return JSON.stringify(body, null, 2);
}

function buildExamples(baseUrl: string, endpoint: DocsEndpoint) {
  const query = exampleQuery(endpoint);
  const url = `${baseUrl}/api/v1/${endpoint.slug}${endpoint.method === "GET" && query ? `?${query}` : ""}`;
  const body = exampleBody(endpoint);

  if (endpoint.method === "POST") {
    return {
      curl: `curl -X POST "${url}" \\\n  -H "x-api-key: $SHAWON_API_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '${body}'`,
      javascript: `const response = await fetch(\n  "${url}",\n  {\n    method: "POST",\n    headers: {\n      "x-api-key": process.env.SHAWON_API_KEY,\n      "Content-Type": "application/json",\n    },\n    body: JSON.stringify(${body}),\n  },\n);\n\nconst data = await response.json();\nconsole.log(data);`,
      python: `import os\nimport requests\n\nresponse = requests.post(\n    "${url}",\n    headers={\n        "x-api-key": os.environ["SHAWON_API_KEY"],\n        "Content-Type": "application/json",\n    },\n    json=${body},\n    timeout=30,\n)\n\nprint(response.json())`,
    };
  }

  return {
    curl: `curl "${url}" \\\n  -H "x-api-key: $SHAWON_API_KEY"`,
    javascript: `const response = await fetch(\n  "${url}",\n  {\n    headers: {\n      "x-api-key": process.env.SHAWON_API_KEY,\n    },\n  },\n);\n\nconst data = await response.json();\nconsole.log(data);`,
    python: `import os\nimport requests\n\nresponse = requests.get(\n    "${url}",\n    headers={"x-api-key": os.environ["SHAWON_API_KEY"]},\n    timeout=30,\n)\n\nprint(response.json())`,
  };
}

export function DocsView({
  endpoints,
  baseUrl,
  adultAllowed,
}: {
  endpoints: DocsEndpoint[];
  baseUrl: string;
  adultAllowed: boolean;
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>("all");

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return endpoints.filter((endpoint) => {
      if (category !== "all" && endpoint.category !== category) return false;
      if (!needle) return true;
      return (
        endpoint.name.toLowerCase().includes(needle) ||
        endpoint.slug.toLowerCase().includes(needle) ||
        endpoint.description.toLowerCase().includes(needle) ||
        endpoint.tagline.toLowerCase().includes(needle)
      );
    });
  }, [endpoints, query, category]);

  const categories = useMemo(
    () =>
      CATEGORY_ORDER.map((key) => ({
        key,
        label: CATEGORY_META[key].label,
        count: endpoints.filter((endpoint) => endpoint.category === key).length,
      })).filter((item) => item.count > 0),
    [endpoints],
  );

  return (
    <div className="docs-layout">
      <nav className="docs-nav">
        <div className="docs-nav-group">
          <div className="docs-nav-label">Get started</div>
          <a href="#overview">Overview</a>
          <a href="#authentication">Authentication</a>
          <a href="#quickstart">Quickstart</a>
        </div>

        <div className="docs-nav-group">
          <div className="docs-nav-label">API reference</div>
          <div className="docs-nav-search">
            <Search size={12} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Filter endpoints…"
              aria-label="Filter endpoints"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear filter"
                className="docs-nav-clear"
              >
                <X size={11} />
              </button>
            )}
          </div>
          {categories.map((item) => {
            const items = filtered.filter((endpoint) => endpoint.category === item.key);
            if (!items.length) return null;
            return (
              <div key={item.key} className="docs-nav-sub">
                <button
                  type="button"
                  className={`docs-nav-cat${category === item.key ? " active" : ""}`}
                  onClick={() => setCategory(category === item.key ? "all" : item.key)}
                >
                  {item.label}
                  <span>{item.count}</span>
                </button>
                {items.map((endpoint) => (
                  <a href={`#${endpoint.slug}`} key={endpoint.slug}>
                    {endpoint.name}
                    <span className={`method method-xs${endpoint.method === "POST" ? " post" : ""}`}>
                      {endpoint.method}
                    </span>
                  </a>
                ))}
              </div>
            );
          })}
          {filtered.length === 0 && (
            <div className="docs-nav-empty">No endpoint matches “{query}”.</div>
          )}
        </div>

        <div className="docs-nav-group">
          <div className="docs-nav-label">Platform</div>
          <a href="#rate-limits">Rate limits</a>
          <a href="#response-format">Response format</a>
          <a href="#errors">Errors</a>
        </div>
      </nav>

      <div className="docs-content">
        <section id="overview">
          <div className="badge accent" style={{ marginBottom: 12 }}>
            <Terminal /> API v1
          </div>
          <h2>{endpoints.length} APIs. One clean contract.</h2>
          <p>
            The Shawon API gateway gives you a single authentication model, consistent JSON
            responses and account-level usage controls across every endpoint. Your requests
            are routed server-side, so provider endpoints are never exposed to your client.
          </p>
          <div className="docs-auth-box">
            <ShieldCheck />
            <span>
              <strong style={{ color: "var(--text)" }}>Base URL:</strong>{" "}
              <code className="inline-code">{baseUrl}/api/v1</code>
              <br />
              All requests require your API key. All upstream URLs stay private.
            </span>
          </div>

          <div className="grid grid-3" style={{ marginTop: 18 }}>
            <div className="card card-pad">
              <div className="card-title">200 / day free</div>
              <div className="hint" style={{ marginTop: 5 }}>
                Every account gets 200 requests each UTC day, shared across all keys.
              </div>
            </div>
            <div className="card card-pad">
              <div className="card-title">Per-minute throttles</div>
              <div className="hint" style={{ marginTop: 5 }}>
                Account and endpoint rate limits protect the gateway from bursts.
              </div>
            </div>
            <div className="card card-pad">
              <div className="card-title">Consistent JSON</div>
              <div className="hint" style={{ marginTop: 5 }}>
                Every JSON response includes a credit field and a stable error envelope.
              </div>
            </div>
          </div>

          <div className="docs-endpoint-index">
            <div className="field-row" style={{ marginBottom: 12 }}>
              <div>
                <div className="card-title">Browse the catalog</div>
                <div className="card-subtitle">
                  {endpoints.length} endpoints grouped by category
                </div>
              </div>
              <Link href="/playground" className="btn btn-outline btn-sm">
                <Play /> Try them live
              </Link>
            </div>
            {categories.map((item) => (
              <div key={item.key} className="docs-index-group">
                <div className="docs-index-cat">
                  {CATEGORY_META[item.key].label}
                  <span className="faint">{item.count}</span>
                </div>
                <div className="docs-index-items">
                  {endpoints
                    .filter((endpoint) => endpoint.category === item.key)
                    .map((endpoint) => (
                      <a href={`#${endpoint.slug}`} className="docs-index-item" key={endpoint.slug}>
                        <span className="api-mini-icon">
                          <ApiIcon slug={endpoint.slug} size={13} />
                        </span>
                        <span className="docs-index-name">{endpoint.name}</span>
                        {endpoint.adult && <Lock size={10} className="docs-index-lock" />}
                        <span
                          className={`method method-xs${endpoint.method === "POST" ? " post" : ""}`}
                        >
                          {endpoint.method}
                        </span>
                      </a>
                    ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section id="authentication">
          <h2>Authentication</h2>
          <p>
            Pass your key in the <code className="inline-code">x-api-key</code> header. A
            Bearer token is also accepted:{" "}
            <code className="inline-code">Authorization: Bearer sk_live_…</code>. Keys are
            shown once, stored as SHA-256 hashes, and can be revoked at any time.
          </p>
          <CodeBlock
            label="shell · authentication"
            code={`curl "${baseUrl}/api/v1/chatgpt-4o?text=Hello" \\\n  -H "x-api-key: $SHAWON_API_KEY"`}
          />
          <div className="docs-auth-box">
            <KeyRound />
            <span>
              Create and rotate keys in{" "}
              <Link href="/keys" style={{ color: "var(--accent)" }}>
                API Keys
              </Link>
              . Every key on your account shares the same daily quota and per-minute limit.
            </span>
          </div>
        </section>

        <section id="quickstart">
          <h2>Quickstart</h2>
          <p>
            Make your first request in three steps: create an account, generate a key, then
            call any endpoint with a <code className="inline-code">GET</code> request.
            POST is also supported — send the parameter as a JSON body.
          </p>
          <div className="steps-grid">
            <div className="card step-card">
              <div className="step-num">01</div>
              <h3>Create a key</h3>
              <p>Open API Keys and generate a named key. Copy it immediately.</p>
            </div>
            <div className="card step-card">
              <div className="step-num">02</div>
              <h3>Pick an endpoint</h3>
              <p>Use the reference below, or test it visually in the playground.</p>
            </div>
            <div className="card step-card">
              <div className="step-num">03</div>
              <h3>Send + observe</h3>
              <p>Usage, quota headers and request logs update as soon as you call it.</p>
            </div>
          </div>
        </section>

        <section>
          {CATEGORY_ORDER.map((key) => {
            const items = filtered.filter((endpoint) => endpoint.category === key);
            if (!items.length) return null;
            return (
              <div key={key}>
                <div className="api-category-head" style={{ marginTop: 20 }}>
                  <h3 style={{ fontSize: 16 }}>{CATEGORY_META[key].label}</h3>
                  <span>{CATEGORY_META[key].description}</span>
                </div>
                {items.map((endpoint) => (
                  <EndpointDoc
                    key={endpoint.slug}
                    endpoint={endpoint}
                    baseUrl={baseUrl}
                    adultAllowed={adultAllowed}
                  />
                ))}
              </div>
            );
          })}
          {filtered.length === 0 && (
            <div className="empty-state" style={{ marginTop: 24 }}>
              <div className="empty-icon">
                <Filter />
              </div>
              <div className="empty-title">Nothing matches that filter</div>
              <div className="empty-copy">
                Try a different keyword, or clear the category filter in the sidebar.
              </div>
            </div>
          )}
        </section>

        <section id="rate-limits">
          <h2>Rate limits</h2>
          <p>
            Two controls apply to every request: a daily account quota and a per-minute
            throttle. The gateway may also apply global and per-IP protections during
            traffic spikes.
          </p>
          <div className="table-wrap card" style={{ marginTop: 14 }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Scope</th>
                  <th>Limit</th>
                  <th>Window</th>
                  <th>On exceed</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="strong">Account quota</td>
                  <td>200 requests (free plan)</td>
                  <td>Resets 00:00 UTC</td>
                  <td>429 daily_quota_exceeded</td>
                </tr>
                <tr>
                  <td className="strong">Account throttle</td>
                  <td>30 req / min (free plan)</td>
                  <td>60 seconds</td>
                  <td>429 rate_limit_exceeded</td>
                </tr>
                <tr>
                  <td className="strong">Endpoint throttle</td>
                  <td>Set by platform</td>
                  <td>60 seconds</td>
                  <td>429 rate_limit_exceeded</td>
                </tr>
              </tbody>
            </table>
          </div>
          <h3>Limit headers</h3>
          <p>Every successful response includes these headers so your client can adapt:</p>
          <CodeBlock
            label="response headers"
            code={`x-ratelimit-limit: 30\nx-ratelimit-remaining: 28\nx-ratelimit-reset: 43\nx-quota-limit: 200\nx-quota-remaining: 176\nx-quota-used: 24\nx-request-id: 9b2f...`}
          />
          <p>
            When a limit is exceeded, the response includes{" "}
            <code className="inline-code">Retry-After</code> in seconds. Back off and retry
            after that window.
          </p>
        </section>

        <section id="response-format">
          <h2>Response format</h2>
          <p>
            Successful calls return the provider&apos;s useful payload as JSON, sanitized
            and with a single platform credit. Other provider credits are removed, and
            internal upstream addresses are never returned. Binary media endpoints return
            the image or video bytes directly and put the credit in the{" "}
            <code className="inline-code">x-credit</code> header.
          </p>
          <CodeBlock
            label="json"
            code={`{\n  "response": "I'm doing well, thanks for asking!",\n  "credit": "Shawon"\n}`}
          />
          <p>
            Errors use a stable envelope with a machine-readable code and a safe message:
          </p>
          <CodeBlock
            label="json · error"
            code={`{\n  "success": false,\n  "credit": "Shawon",\n  "error": {\n    "code": "daily_quota_exceeded",\n    "message": "Daily quota reached."\n  },\n  "request_id": "…"\n}`}
          />
        </section>

        <section id="errors">
          <h2>Errors</h2>
          <div className="table-wrap card">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Status</th>
                  <th>Code</th>
                  <th>Meaning</th>
                </tr>
              </thead>
              <tbody>
                <tr><td>400</td><td className="mono-cell">missing_parameter</td><td>The required input is missing.</td></tr>
                <tr><td>401</td><td className="mono-cell">invalid_api_key</td><td>The key is invalid or revoked.</td></tr>
                <tr><td>403</td><td className="mono-cell">account_inactive</td><td>The account is suspended or past due.</td></tr>
                <tr><td>403</td><td className="mono-cell">adult_access_required</td><td>The endpoint requires 18+ access on the account.</td></tr>
                <tr><td>404</td><td className="mono-cell">unknown_endpoint</td><td>The endpoint does not exist.</td></tr>
                <tr><td>429</td><td className="mono-cell">daily_quota_exceeded</td><td>Your daily quota is exhausted.</td></tr>
                <tr><td>429</td><td className="mono-cell">rate_limit_exceeded</td><td>Per-minute throttle reached.</td></tr>
                <tr><td>502</td><td className="mono-cell">upstream_error</td><td>The provider could not complete the request.</td></tr>
                <tr><td>503</td><td className="mono-cell">endpoint_disabled</td><td>The endpoint is temporarily disabled.</td></tr>
              </tbody>
            </table>
          </div>
          <p style={{ marginTop: 14 }}>
            Need more room?{" "}
            <Link href="/billing" style={{ color: "var(--accent)" }}>
              Compare plans <ArrowUpRight size={11} style={{ display: "inline" }} />
            </Link>
            .
          </p>
        </section>
      </div>

      <aside className="docs-aside">
        <h4>On this page</h4>
        <a href="#overview">Overview</a>
        <a href="#authentication">Authentication</a>
        <a href="#quickstart">Quickstart</a>
        <a href="#rate-limits">Rate limits</a>
        <a href="#response-format">Response format</a>
        <a href="#errors">Errors</a>
        <div className="divider" />
        <h4>Categories</h4>
        {categories.map((item) => (
          <a
            href={`#${item.key}`}
            key={item.key}
            onClick={() => setCategory(item.key)}
          >
            {item.label} <span className="faint">{item.count}</span>
          </a>
        ))}
        <div className="divider" />
        <h4>Need a key?</h4>
        <Link href="/keys?create=1" className="btn btn-primary btn-sm" style={{ width: "100%" }}>
          Generate key
        </Link>
        <Link href="/playground" className="btn btn-ghost btn-sm" style={{ width: "100%", marginTop: 6 }}>
          Open playground <ArrowRight />
        </Link>
      </aside>
    </div>
  );
}

function EndpointDoc({
  endpoint,
  baseUrl,
  adultAllowed,
}: {
  endpoint: DocsEndpoint;
  baseUrl: string;
  adultAllowed: boolean;
}) {
  const examples = buildExamples(baseUrl, endpoint);
  const [language, setLanguage] = useState<"curl" | "javascript" | "python">("curl");
  const [copied, setCopied] = useState(false);
  const code = examples[language];
  const response = JSON.stringify(endpoint.sampleResponse, null, 2);
  const responseType = endpoint.responseType ?? "application/json";
  const requestUrl = `${baseUrl}/api/v1/${endpoint.slug}${
    endpoint.method === "GET" && exampleQuery(endpoint) ? `?${exampleQuery(endpoint)}` : ""
  }`;

  async function copy() {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  const locked = Boolean(endpoint.adult) && !adultAllowed;

  return (
    <div id={endpoint.slug} className="docs-endpoint" style={{ scrollMarginTop: 24 }}>
      <div className="docs-endpoint-head">
        <span className="api-mini-icon">
          <ApiIcon slug={endpoint.slug} />
        </span>
        <h3>{endpoint.name}</h3>
        <span className={`method${endpoint.method === "POST" ? " post" : ""}`}>
          {endpoint.method}
        </span>
        {endpoint.adult && <span className="badge danger">18+ access</span>}
        {!endpoint.enabled && <span className="badge danger">Temporarily unavailable</span>}
        <span className="badge docs-endpoint-cat">
          {CATEGORY_META[endpoint.category].label}
        </span>
      </div>
      <p>{endpoint.description}</p>

      {locked && (
        <div className="docs-endpoint-locked">
          <Lock size={13} />
          <span>
            This endpoint needs 18+ access on your account. Contact the platform team to
            enable it.
          </span>
        </div>
      )}

      <div className="code-block" style={{ marginTop: 10 }}>
        <div className="code-head">
          <span>{endpoint.slug}</span>
          <span className="inline" style={{ gap: 8 }}>
            <span>{endpoint.method}</span>
            <CopyButton value={requestUrl} />
          </span>
        </div>
        <pre>{requestUrl}</pre>
      </div>

      <h3>Parameters</h3>
      <div className="table-wrap card">
        <table className="data-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Type</th>
              <th>Required</th>
              <th>Description</th>
            </tr>
          </thead>
          <tbody>
            {endpoint.params.length ? (
              endpoint.params.map((param) => (
                <tr key={param.name}>
                  <td className="mono-cell">{param.name}</td>
                  <td className="mono-cell">{param.type}</td>
                  <td>
                    {param.required ? (
                      <span className="badge warn">Required</span>
                    ) : (
                      <span className="badge">Optional</span>
                    )}
                  </td>
                  <td>
                    {param.label} — {param.placeholder}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={4}>No parameters required.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="field-row" style={{ marginTop: 20, marginBottom: 8 }}>
        <h3 style={{ margin: 0 }}>Request example</h3>
        <div className="range-tabs">
          {(["curl", "javascript", "python"] as const).map((item) => (
            <button
              key={item}
              type="button"
              className={language === item ? "active" : ""}
              onClick={() => setLanguage(item)}
            >
              {item === "curl" ? "cURL" : item === "javascript" ? "JavaScript" : "Python"}
            </button>
          ))}
        </div>
      </div>
      <div className="code-block">
        <div className="code-head">
          <span>{language}</span>
          <button className="btn btn-ghost btn-sm" type="button" onClick={copy} style={{ height: 22, padding: "0 6px" }}>
            {copied ? <Check /> : <Copy />}
          </button>
        </div>
        <pre>{code}</pre>
      </div>

      <div className="field-row" style={{ marginTop: 18, marginBottom: 8 }}>
        <h3 style={{ margin: 0 }}>Example response</h3>
        <span className="badge accent">
          <ShieldCheck /> {endpoint.responseType ? "x-credit: Shawon" : "credit: Shawon"}
        </span>
      </div>
      <div className="code-block">
        <div className="code-head">
          <span>200 · {responseType}</span>
          <CopyButton value={response} />
        </div>
        <pre>{response}</pre>
      </div>
      <div className="docs-endpoint-foot">
        <p className="hint">
          {endpoint.responseType
            ? "This endpoint returns raw media bytes, not JSON. The credit is sent in the x-credit header."
            : "Illustrative shape — provider payloads may contain additional fields. The credit field is always present."}
        </p>
        <Link
          href={`/playground?endpoint=${endpoint.slug}`}
          className="btn btn-outline btn-sm"
        >
          <Play /> Test this endpoint
        </Link>
      </div>
    </div>
  );
}
