"use client";

import { useMemo, useState } from "react";
import type { UsageSeriesPoint } from "@/lib/data";
import { formatNumber } from "@/lib/utils";

const WIDTH = 760;
const HEIGHT = 215;
const PAD_X = 12;
const PAD_TOP = 14;
const PAD_BOTTOM = 24;

function shortDay(day: string) {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

export function UsageChart({
  series,
  title = "Request volume",
  subtitle = "Daily requests across every key",
  ranges = [7, 14, 30],
  showErrors = true,
}: {
  series: UsageSeriesPoint[];
  title?: string;
  subtitle?: string;
  ranges?: number[];
  showErrors?: boolean;
}) {
  const [range, setRange] = useState(ranges[ranges.length - 1] ?? 14);
  const [hover, setHover] = useState<number | null>(null);

  const visible = useMemo(() => series.slice(-range), [series, range]);
  const total = visible.reduce((sum, point) => sum + point.requests, 0);
  const errors = visible.reduce((sum, point) => sum + point.errors, 0);
  const max = Math.max(1, ...visible.map((point) => point.requests));
  const points = visible.map((point, index) => {
    const x =
      visible.length === 1
        ? WIDTH / 2
        : PAD_X + (index / (visible.length - 1)) * (WIDTH - PAD_X * 2);
    const y =
      PAD_TOP +
      (1 - point.requests / max) * (HEIGHT - PAD_TOP - PAD_BOTTOM);
    return { x, y, ...point };
  });

  const line = points.map((point, index) => `${index === 0 ? "M" : "L"}${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(" ");
  const area = points.length
    ? `${line} L${points[points.length - 1].x.toFixed(1)},${HEIGHT - PAD_BOTTOM} L${points[0].x.toFixed(1)},${HEIGHT - PAD_BOTTOM} Z`
    : "";
  const labelIndexes = visible.length
    ? [0, Math.round((visible.length - 1) / 3), Math.round(((visible.length - 1) * 2) / 3), visible.length - 1].filter(
        (value, index, array) => array.indexOf(value) === index,
      )
    : [];
  const activePoint = hover !== null ? points[hover] : null;

  return (
    <div className="card chart-card">
      <div className="chart-top">
        <div>
          <div className="chart-title">{title}</div>
          <div className="chart-sub">{subtitle}</div>
          <div className="chart-total">
            <strong>{formatNumber(total)}</strong>
            <span>requests · {formatNumber(errors)} errors</span>
          </div>
        </div>
        <div className="range-tabs">
          {ranges.map((value) => (
            <button
              key={value}
              className={range === value ? "active" : ""}
              onClick={() => {
                setRange(value);
                setHover(null);
              }}
              type="button"
            >
              {value}d
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="empty-state" style={{ padding: "45px 10px 55px" }}>
          <div className="empty-title">No traffic yet</div>
          <div className="empty-copy">Your first request will show up here.</div>
        </div>
      ) : (
        <>
          <div className="chart-wrap">
            <svg
              viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
              className="chart-svg"
              role="img"
              aria-label={`${title}: ${total} requests`}
              onMouseLeave={() => setHover(null)}
              onMouseMove={(event) => {
                const rect = event.currentTarget.getBoundingClientRect();
                const ratio = (event.clientX - rect.left) / rect.width;
                const index = Math.min(
                  points.length - 1,
                  Math.max(0, Math.round(ratio * (points.length - 1))),
                );
                setHover(index);
              }}
            >
              <defs>
                <linearGradient id="areaFill" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="#8df5bd" stopOpacity="0.19" />
                  <stop offset="75%" stopColor="#8df5bd" stopOpacity="0.015" />
                  <stop offset="100%" stopColor="#8df5bd" stopOpacity="0" />
                </linearGradient>
              </defs>

              {[0.25, 0.5, 0.75, 1].map((fraction) => {
                const y = PAD_TOP + fraction * (HEIGHT - PAD_TOP - PAD_BOTTOM);
                return (
                  <line
                    key={fraction}
                    x1={PAD_X}
                    x2={WIDTH - PAD_X}
                    y1={y}
                    y2={y}
                    className="chart-grid"
                  />
                );
              })}

              <path d={area} className="chart-area" />
              <path d={line} className="chart-line" />

              {points.length > 0 && (
                <circle
                  cx={points[points.length - 1].x}
                  cy={points[points.length - 1].y}
                  r="3"
                  className="chart-dot"
                />
              )}

              {activePoint && (
                <g>
                  <line
                    x1={activePoint.x}
                    x2={activePoint.x}
                    y1={PAD_TOP}
                    y2={HEIGHT - PAD_BOTTOM}
                    stroke="rgba(141,245,189,.22)"
                    strokeDasharray="3 4"
                  />
                  <circle
                    cx={activePoint.x}
                    cy={activePoint.y}
                    r="4"
                    className="chart-dot"
                  />
                </g>
              )}
            </svg>

            {activePoint && (
              <div
                className="chart-tooltip visible"
                style={{
                  left: `${(activePoint.x / WIDTH) * 100}%`,
                  top: `${(activePoint.y / HEIGHT) * 100}%`,
                }}
              >
                <div className="tt-day">{shortDay(activePoint.day)}</div>
                <div className="tt-value">{formatNumber(activePoint.requests)} requests</div>
                {showErrors && activePoint.errors > 0 && (
                  <div className="tt-error">{formatNumber(activePoint.errors)} errors</div>
                )}
              </div>
            )}
          </div>

          <div className="chart-labels">
            {labelIndexes.map((index) => (
              <span key={index}>{shortDay(visible[index].day)}</span>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
