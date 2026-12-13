"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  Copy,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Play,
  Send,
  Sparkles,
  Terminal,
} from "lucide-react";
import {
  API_CATALOG,
  CATEGORY_META,
  CATEGORY_ORDER,
  type ApiCategory,
  type ApiParam,
  type CatalogEndpoint,
} from "@/lib/catalog";
import { ApiIcon } from "@/components/api-icon";

type PlaygroundEndpoint = CatalogEndpoint & { enabled: boolean };

type ResponseState = {
  status: number;
  body: string;
  latency: number;
  requestId?: string;
  contentType?: string;
  previewUrl?: string;
  mediaKind?: "image" | "video" | "audio" | "file";
  size?: number;
} | null;

function isBinaryContentType(contentType: string) {
  const type = contentType.split(";")[0].trim().toLowerCase();
  if (!type) return false;
  if (type.startsWith("text/") || type.includes("json") || type.includes("xml")) {
    return false;
  }
  return true;
}

const SESSION_KEY = "shawon_playground_key";

function defaultValues(endpoint: PlaygroundEndpoint) {
  return Object.fromEntries(
    endpoint.params.map((param) => [param.name, endpoint.exampleValues[param.name] ?? ""]),
  );
}

export function Playground({
  endpoints,
  initialSlug,
  keyCount,
  adultAllowed,
  adultEnabled,
}: {
  endpoints: PlaygroundEndpoint[];
  initialSlug?: string;
  keyCount: number;
  adultAllowed: boolean;
  adultEnabled: boolean;
}) {
  const available = endpoints.length ? endpoints : (API_CATALOG as PlaygroundEndpoint[]);
  const isLocked = (endpoint: PlaygroundEndpoint) =>
    Boolean(endpoint.adult) && (!adultAllowed || !adultEnabled);

  const initial =
    available.find(
      (endpoint) => endpoint.slug === initialSlug && endpoint.enabled && !isLocked(endpoint),
    ) ??
    available.find((endpoint) => endpoint.enabled && !isLocked(endpoint)) ??
    available[0];

  const [selected, setSelected] = useState(initial.slug);
  const [values, setValues] = useState<Record<string, Record<string, string>>>(() =>
    Object.fromEntries(available.map((endpoint) => [endpoint.slug, defaultValues(endpoint)])),
  );
  const [categoryFilter, setCategoryFilter] = useState<ApiCategory | "all">("all");
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<ResponseState>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [curlCopied, setCurlCopied] = useState(false);
  const [origin, setOrigin] = useState("https://your-domain.com");
  const previewRef = useRef<string | null>(null);

  const clearPreview = () => {
    if (previewRef.current) {
      URL.revokeObjectURL(previewRef.current);
      previewRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    };
  }, []);

  const endpoint = available.find((item) => item.slug === selected) ?? available[0];
  const endpointValues = values[selected] ?? defaultValues(endpoint);
  const locked = isLocked(endpoint);
  const enabled = endpoint.enabled && !locked;

  useEffect(() => {
    setOrigin(window.location.origin);
    const saved = window.sessionStorage.getItem(SESSION_KEY);
    if (saved) setApiKey(saved);
  }, []);

  useEffect(() => {
    if (!remember) {
      window.sessionStorage.removeItem(SESSION_KEY);
      return;
    }
    if (apiKey) window.sessionStorage.setItem(SESSION_KEY, apiKey);
  }, [apiKey, remember]);

  const activeCategories = useMemo(
    () =>
      CATEGORY_ORDER.filter((category) => {
        if (category === "adult" && !adultEnabled) return false;
        return available.some((item) => item.category === category);
      }),
    [available, adultEnabled],
  );

  const visibleCategories =
    categoryFilter === "all"
      ? activeCategories
      : activeCategories.filter((category) => category === categoryFilter);

  function buildQuery(valuesForEndpoint: Record<string, string>) {
    const query = new URLSearchParams();
    for (const param of endpoint.params) {
      const value = (valuesForEndpoint[param.name] ?? "").trim();
      if (value) query.set(param.name, value);
    }
    return query.toString();
  }

  function buildBody(valuesForEndpoint: Record<string, string>) {
    const body: Record<string, string | number> = {};
    for (const param of endpoint.params) {
      const value = (valuesForEndpoint[param.name] ?? "").trim();
      if (!value) continue;
      body[param.name] =
        param.type === "number" && /^\d+$/.test(value) ? Number(value) : value;
    }
    return body;
  }

  const requestUrl = useMemo(() => {
    const query = buildQuery(endpointValues);
    const suffix = endpoint.method === "GET" && query ? `?${query}` : "";
    return `${origin}/api/v1/${endpoint.slug}${suffix}`;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endpoint, endpointValues, origin]);

  const curl = useMemo(() => {
    if (endpoint.method === "POST") {
      const body = JSON.stringify(buildBody(endpointValues), null, 2);
      return `curl -X POST "${origin}/api/v1/${endpoint.slug}" \\\n  -H "x-api-key: $SHAWON_API_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '${body}'`;
    }
    return `curl "${requestUrl}" \\\n  -H "x-api-key: $SHAWON_API_KEY"`;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endpoint, endpointValues, origin, requestUrl]);

  function setValue(name: string, value: string) {
    setValues((current) => ({
      ...current,
      [selected]: { ...(current[selected] ?? {}), [name]: value },
    }));
  }

  async function send() {
    setError("");
    if (!apiKey.trim()) {
      setError("Paste an API key from the API Keys page to send a request.");
      return;
    }
    if (locked) {
      setError(
        adultEnabled
          ? "This endpoint requires 18+ access, which has not been granted on this account."
          : "18+ endpoints are currently disabled on this platform.",
      );
      return;
    }
    if (!endpoint.enabled) {
      setError("This endpoint is temporarily disabled by the platform.");
      return;
    }
    const missing = endpoint.params.find(
      (param) => param.required && !(endpointValues[param.name] ?? "").trim(),
    );
    if (missing) {
      setError(`Enter a ${missing.label.toLowerCase()}.`);
      return;
    }

    setLoading(true);
    setResponse(null);
    const started = performance.now();
    try {
      const query = buildQuery(endpointValues);
      const isPost = endpoint.method === "POST";
      const url = isPost
        ? `/api/v1/${endpoint.slug}`
        : `/api/v1/${endpoint.slug}${query ? `?${query}` : ""}`;
      const result = await fetch(url, {
        method: isPost ? "POST" : "GET",
        headers: {
          "x-api-key": apiKey.trim(),
          ...(isPost ? { "Content-Type": "application/json" } : {}),
        },
        body: isPost ? JSON.stringify(buildBody(endpointValues)) : undefined,
        cache: "no-store",
      });
      const contentType = result.headers.get("content-type") ?? "";
      const latency = Math.round(performance.now() - started);
      const requestId = result.headers.get("x-request-id") ?? undefined;

      clearPreview();

      if (isBinaryContentType(contentType)) {
        const blob = await result.blob();
        const previewUrl = URL.createObjectURL(blob);
        previewRef.current = previewUrl;
        const mediaKind = contentType.startsWith("image/")
          ? "image"
          : contentType.startsWith("video/")
            ? "video"
            : contentType.startsWith("audio/")
              ? "audio"
              : "file";

        setResponse({
          status: result.status,
          body: `${contentType || "application/octet-stream"} · ${blob.size.toLocaleString()} bytes`,
          latency,
          requestId,
          contentType,
          previewUrl,
          mediaKind,
          size: blob.size,
        });
      } else {
        const text = await result.text();
        let formatted = text;
        try {
          formatted = JSON.stringify(JSON.parse(text), null, 2);
        } catch {
          // keep text
        }
        setResponse({
          status: result.status,
          body: formatted,
          latency,
          requestId,
          contentType,
        });
      }
    } catch {
      setError("The request could not reach the gateway. Check your connection.");
    } finally {
      setLoading(false);
    }
  }

  async function copyResponse() {
    if (!response) return;
    await navigator.clipboard.writeText(response.body);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  async function copyCurl() {
    await navigator.clipboard.writeText(curl);
    setCurlCopied(true);
    setTimeout(() => setCurlCopied(false), 1500);
  }

  function changeEndpoint(slug: string) {
    setSelected(slug);
    setResponse(null);
    setError("");
  }

  function renderField(param: ApiParam) {
    const value = endpointValues[param.name] ?? "";
    const hint =
      param.type === "url"
        ? "http or https"
        : param.type === "number"
          ? "minutes"
          : param.required
            ? `${value.length} / 4,000`
            : "optional";

    if (param.name === "text") {
      return (
        <div className="field" key={param.name}>
          <div className="field-row">
            <label className="label" htmlFor={`param-${param.name}`}>
              {param.label}
            </label>
            <span className="hint">{hint}</span>
          </div>
          <textarea
            id={`param-${param.name}`}
            className="textarea"
            value={value}
            onChange={(event) => setValue(param.name, event.target.value)}
            placeholder={param.placeholder}
            maxLength={4000}
            onKeyDown={(event) => {
              if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
                event.preventDefault();
                void send();
              }
            }}
          />
        </div>
      );
    }

    return (
      <div className="field" key={param.name}>
        <div className="field-row">
          <label className="label" htmlFor={`param-${param.name}`}>
            {param.label}
          </label>
          <span className="hint">{hint}</span>
        </div>
        <input
          id={`param-${param.name}`}
          className="input"
          type={param.type === "number" ? "number" : param.type === "url" ? "url" : "text"}
          min={param.type === "number" ? 1 : undefined}
          max={param.type === "number" ? 1440 : undefined}
          value={value}
          onChange={(event) => setValue(param.name, event.target.value)}
          placeholder={param.placeholder}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              void send();
            }
          }}
        />
      </div>
    );
  }

  return (
    <div className="playground">
      <aside className="pg-side">
        <div className="card pg-card">
          <div className="pg-side-label">Categories</div>
          <div className="pg-filter">
            <button
              type="button"
              className={`pg-filter-btn${categoryFilter === "all" ? " active" : ""}`}
              onClick={() => setCategoryFilter("all")}
            >
              All <span>{available.length}</span>
            </button>
            {activeCategories.map((category) => (
              <button
                key={category}
                type="button"
                className={`pg-filter-btn${categoryFilter === category ? " active" : ""}${
                  category === "adult" ? " adult" : ""
                }`}
                onClick={() => setCategoryFilter(category)}
              >
                {CATEGORY_META[category].label}
                <span>{available.filter((item) => item.category === category).length}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="card pg-card">
          <div className="pg-side-label">Endpoints</div>
          <div className="pg-endpoint-list">
            {visibleCategories.map((category) => {
              const items = available.filter((item) => item.category === category);
              if (!items.length) return null;
              return (
                <div key={category} style={{ marginBottom: 4 }}>
                  <div className="pg-group-label">
                    {CATEGORY_META[category].label}
                    {category === "adult" && <Lock size={9} />}
                  </div>
                  {items.map((item) => {
                    const itemLocked = isLocked(item);
                    return (
                      <button
                        key={item.slug}
                        type="button"
                        className={`pg-endpoint${selected === item.slug ? " active" : ""}${
                          itemLocked ? " locked" : ""
                        }`}
                        onClick={() => changeEndpoint(item.slug)}
                      >
                        <span className={`method${item.method === "POST" ? " post" : ""}`}>
                          {item.method}
                        </span>
                        <span style={{ flex: 1 }}>{item.name}</span>
                        {itemLocked ? (
                          <Lock size={11} />
                        ) : !item.enabled ? (
                          <span className="badge danger">Off</span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>

        <div className="card pg-card">
          <div className="pg-side-label" style={{ marginBottom: 8 }}>
            Authentication
          </div>
          <div className="field">
            <div className="field-row">
              <label className="label" htmlFor="playground-key">
                API key
              </label>
              <Link href="/keys" className="link-btn">
                Create key
              </Link>
            </div>
            <div className="input-wrap">
              <input
                id="playground-key"
                className="input"
                style={{ paddingLeft: 11, paddingRight: 36, fontFamily: "var(--mono)", fontSize: 10.5 }}
                type={showKey ? "text" : "password"}
                placeholder="sk_live_…"
                value={apiKey}
                onChange={(event) => setApiKey(event.target.value)}
                autoComplete="off"
                spellCheck={false}
              />
              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowKey((value) => !value)}
                aria-label={showKey ? "Hide key" : "Show key"}
              >
                {showKey ? <EyeOff /> : <Eye />}
              </button>
            </div>
          </div>
          <label className="check" style={{ marginTop: 10 }}>
            <input
              type="checkbox"
              checked={remember}
              onChange={(event) => setRemember(event.target.checked)}
            />
            Keep in this browser session
          </label>
          <div className="pg-key-warning" style={{ marginTop: 10 }}>
            <AlertTriangle />
            {keyCount === 0 ? (
              <span>
                You have no keys yet.{" "}
                <Link href="/keys?create=1" style={{ color: "var(--accent)" }}>
                  Create one first
                </Link>
                .
              </span>
            ) : (
              <span>
                Requests go through this site&apos;s gateway. Your key is never stored on
                our servers beyond its hash.
              </span>
            )}
          </div>
        </div>
      </aside>

      <div className="pg-main">
        <div className="card">
          <div className="card-header">
            <div className="inline">
              <span className="api-mini-icon">
                <ApiIcon slug={endpoint.slug} />
              </span>
              <div>
                <div className="card-title">{endpoint.name}</div>
                <div className="card-subtitle">{endpoint.tagline}</div>
              </div>
            </div>
            <div className="inline">
              <span className={`method${endpoint.method === "POST" ? " post" : ""}`}>
                {endpoint.method}
              </span>
              {endpoint.badge && (
                <span className={`badge${endpoint.adult ? " danger" : " accent"}`}>
                  {endpoint.badge}
                </span>
              )}
              {enabled ? (
                <span className="badge accent">
                  <span className="badge-dot" /> Live
                </span>
              ) : locked ? (
                <span className="badge danger">
                  <Lock /> Locked
                </span>
              ) : (
                <span className="badge danger">Disabled</span>
              )}
            </div>
          </div>

          {locked && (
            <div className="pg-locked">
              <Lock />
              <div>
                <strong>18+ access required</strong>
                <p>
                  {adultEnabled
                    ? "These endpoints need the 18+ permission, which is granted per account by the platform team."
                    : "18+ endpoints are currently disabled platform-wide. Contact support if you believe this is a mistake."}
                </p>
                {adultAllowed && adultEnabled ? null : (
                  <Link href="/billing" className="btn btn-outline btn-sm">
                    <Sparkles /> Request access
                  </Link>
                )}
              </div>
            </div>
          )}

          <div className="pg-request-bar">
            <span className={`method${endpoint.method === "POST" ? " post" : ""}`}>
              {endpoint.method}
            </span>
            <div className="pg-url" title={requestUrl}>
              {requestUrl.replace(origin, "")}
            </div>
            <button
              className="btn btn-primary"
              type="button"
              onClick={send}
              disabled={loading || !enabled}
            >
              {loading ? <Loader2 className="spin" /> : <Send />}
              {loading ? "Sending" : "Send request"}
            </button>
          </div>

          <div className="pg-body">
            {endpoint.description && (
              <div className="hint pg-description">{endpoint.description}</div>
            )}

            <div className="pg-params">
              {endpoint.params.length ? (
                endpoint.params.map(renderField)
              ) : (
                <div className="hint">This endpoint takes no parameters — just send it.</div>
              )}
            </div>

            {endpoint.params.some((param) => param.name === "text") && (
              <div className="inline" style={{ marginTop: 10, flexWrap: "wrap" }}>
                {[
                  "How are you?",
                  "Explain an API in one sentence.",
                  "Write a product tagline.",
                ].map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    className="badge"
                    style={{ cursor: "pointer" }}
                    onClick={() => setValue("text", prompt)}
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}

            {error && (
              <div className="form-message error" style={{ marginTop: 12 }}>
                {error}
              </div>
            )}

            <div className="divider" />

            <div className="field-row" style={{ marginBottom: 8 }}>
              <div className="card-title">Response</div>
              <div className="inline">
                {response && (
                  <>
                    <span className={`badge ${response.status < 400 ? "accent" : "danger"}`}>
                      {response.status}
                    </span>
                    <span className="badge">{response.latency} ms</span>
                    <button className="copy-btn" onClick={copyResponse} type="button" title="Copy response">
                      {copied ? <Check /> : <Copy />}
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="pg-response">
              <div className="pg-response-head">
                <span>
                  {response
                    ? `${response.contentType || "application/json"} · ${response.latency} ms`
                    : "waiting for a request"}
                </span>
                {response?.requestId && <span>· {response.requestId.slice(0, 8)}</span>}
              </div>
              {response ? (
                response.previewUrl ? (
                  <div style={{ padding: 12 }}>
                    {response.mediaKind === "image" && (
                      <img
                        src={response.previewUrl}
                        alt="API media response"
                        style={{
                          display: "block",
                          maxWidth: "100%",
                          maxHeight: 420,
                          borderRadius: 8,
                        }}
                      />
                    )}
                    {response.mediaKind === "video" && (
                      <video
                        src={response.previewUrl}
                        controls
                        style={{
                          display: "block",
                          width: "100%",
                          maxHeight: 420,
                          borderRadius: 8,
                        }}
                      />
                    )}
                    {response.mediaKind === "audio" && (
                      <audio src={response.previewUrl} controls style={{ width: "100%" }} />
                    )}
                    <div className="inline" style={{ marginTop: 10, gap: 8, flexWrap: "wrap" }}>
                      <span className="badge">{response.contentType || "binary"}</span>
                      {response.size !== undefined && (
                        <span className="badge">{response.size.toLocaleString()} bytes</span>
                      )}
                      <a
                        className="badge"
                        href={response.previewUrl}
                        download={`response-${response.requestId?.slice(0, 8) ?? "media"}`}
                        style={{ cursor: "pointer" }}
                      >
                        Download
                      </a>
                    </div>
                  </div>
                ) : (
                  <pre>{response.body}</pre>
                )
              ) : (
                <div className="empty-state" style={{ minHeight: 245, display: "grid", placeContent: "center" }}>
                  <div className="empty-icon">
                    <Play />
                  </div>
                  <div className="empty-title">Send a test request</div>
                  <div className="empty-copy">
                    Add your key, choose an endpoint and press send. The JSON response will
                    appear here.
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Run it from your terminal</div>
              <div className="card-subtitle">The same request, ready for production.</div>
            </div>
            <button className="btn btn-ghost btn-sm" type="button" onClick={copyCurl}>
              {curlCopied ? <Check /> : <Copy />} Copy
            </button>
          </div>
          <div className="card-body" style={{ paddingTop: 14 }}>
            <div className="code-block">
              <div className="code-head">
                <span>shell · {endpoint.slug}</span>
                <Terminal size={12} />
              </div>
              <pre>{curl}</pre>
            </div>
            <div className="hint" style={{ marginTop: 9 }}>
              Set <code className="inline-code">$SHAWON_API_KEY</code> in your environment.
              View the full reference in{" "}
              <Link href={`/docs#${endpoint.slug}`} style={{ color: "var(--accent)" }}>
                the docs <ArrowUpRight size={10} style={{ display: "inline" }} />
              </Link>
              .
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
