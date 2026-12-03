"use client";

import { useEffect, useState } from "react";
import { formatCount } from "@/lib/badge/format";
import type { BadgeStyle } from "@/lib/badge/render";
import { htmlEmbed, markdownEmbed, publicBadgeUrl, type BadgeSettings } from "@/lib/url";
import {
  CheckIcon,
  CloseIcon,
  CopyIcon,
  DownloadIcon,
  ExternalIcon,
  GitHubIcon,
  LinkIcon,
} from "./icons";

type BadgeCardProps = {
  username: string;
  count: number | undefined;
  settings: BadgeSettings;
  baseUrl: string;
  previewUrl: string;
  zoom: 1 | 2;
  pending: boolean;
  copiedKey: string | null;
  onCopy: (text: string, key: string, message: string) => void;
  onNotify: (message: string, tone?: "ok" | "error") => void;
  onRemove: () => void;
  onTestView: () => void;
};

const HEIGHTS: Record<BadgeStyle, number> = {
  flat: 20,
  "flat-square": 20,
  plastic: 18,
  "for-the-badge": 28,
  pixel: 20,
};

export function BadgeCard({
  username,
  count,
  settings,
  baseUrl,
  previewUrl,
  zoom,
  pending,
  copiedKey,
  onCopy,
  onNotify,
  onRemove,
  onTestView,
}: BadgeCardProps) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [downloading, setDownloading] = useState(false);

  const imageUrl = `${previewUrl}${previewUrl.includes("?") ? "&" : "?"}retry=${retry}`;
  const altLabel = settings.label.trim() || "Profile views";
  const alt = `${altLabel} for ${username}`;
  const publicUrl = publicBadgeUrl(baseUrl, { ...settings, username });
  const html = htmlEmbed(publicUrl, alt);
  const markdown = markdownEmbed(publicUrl, alt);
  const effectiveCount = count === undefined ? undefined : count + settings.base;
  const height = HEIGHTS[settings.style] * zoom;

  useEffect(() => {
    setLoaded(false);
    setFailed(false);
  }, [imageUrl]);

  async function downloadSvg() {
    setDownloading(true);
    try {
      const response = await fetch(previewUrl, { cache: "no-store" });
      if (!response.ok) throw new Error("The SVG request failed.");
      const svg = await response.text();
      const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = `ghpvc-${username}-${settings.style}.svg`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);
      onNotify("SVG downloaded.", "ok");
    } catch {
      onNotify("Could not download the SVG. Try Open instead.", "error");
    } finally {
      setDownloading(false);
    }
  }

  const countLabel =
    count === undefined ? (
      <span className="count-loading">Reading counter</span>
    ) : settings.base > 0 ? (
      <>
        <strong>{formatCount(effectiveCount ?? 0, false)}</strong> shown
        <span className="count-note">
          {formatCount(count, false)} stored + {formatCount(settings.base, false)} base
        </span>
      </>
    ) : (
      <>
        <strong>{formatCount(count, false)}</strong> views on this deployment
      </>
    );

  return (
    <article className="badge-card">
      <header className="badge-card-head">
        <a
          className="account-link"
          href={`https://github.com/${username}`}
          target="_blank"
          rel="noreferrer"
        >
          <GitHubIcon size={15} />
          <span>{username}</span>
          <ExternalIcon size={12} className="account-link-icon" />
        </a>
        <button
          type="button"
          className="icon-button icon-button-quiet"
          onClick={onRemove}
          aria-label={`Remove ${username}`}
          title={`Remove ${username}`}
        >
          <CloseIcon size={15} />
        </button>
      </header>

      <div className={`badge-frame ${settings.style === "pixel" ? "badge-frame-pixel" : ""}`}>
        {settings.style === "pixel" ? (
          <div className="pixel-preview">
            <span className="pixel-dot" aria-hidden="true" />
            <span>1 x 1 SVG. Counts views without rendering a visible badge.</span>
          </div>
        ) : failed ? (
          <div className="badge-failed">
            <span>The badge did not load.</span>
            <button
              type="button"
              className="text-button"
              onClick={() => {
                setRetry((value) => value + 1);
                setFailed(false);
              }}
            >
              Retry
            </button>
          </div>
        ) : (
          <div className="badge-image-wrap">
            {!loaded && <span className="badge-rendering">Rendering SVG</span>}
            {/* The SVG is the product preview, served by this deployment. */}
            <img
              className={`badge-image ${loaded ? "is-loaded" : ""}`}
              src={imageUrl}
              alt={alt}
              style={{ height, maxWidth: "100%", objectFit: "contain" }}
              decoding="async"
              draggable={false}
              onLoad={() => setLoaded(true)}
              onError={() => setFailed(true)}
            />
          </div>
        )}
      </div>

      <div className="badge-meta">
        <p className="count-line">{countLabel}</p>
        <button
          type="button"
          className="text-button test-view"
          onClick={onTestView}
          disabled={pending || count === undefined}
          title="Adds one real view to this counter."
        >
          {pending ? "Adding" : "Test +1"}
        </button>
      </div>

      <div className="badge-actions">
        <button
          type="button"
          className="button button-primary button-small"
          onClick={() => onCopy(html, `${username}:html`, "HTML embed copied.")}
        >
          {copiedKey === `${username}:html` ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
          {copiedKey === `${username}:html` ? "Copied" : "Copy HTML"}
        </button>
        <button
          type="button"
          className="button button-quiet button-small"
          onClick={() => onCopy(markdown, `${username}:markdown`, "Markdown copied.")}
        >
          {copiedKey === `${username}:markdown` ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
          Markdown
        </button>
        <button
          type="button"
          className="button button-quiet button-small"
          onClick={downloadSvg}
          disabled={downloading}
        >
          <DownloadIcon size={14} />
          {downloading ? "Saving" : "SVG"}
        </button>
        <a
          className="button button-quiet button-small"
          href={previewUrl}
          target="_blank"
          rel="noreferrer"
        >
          <ExternalIcon size={14} />
          Open
        </a>
        <button
          type="button"
          className="button button-quiet button-small"
          onClick={() => onCopy(publicUrl, `${username}:url`, "Badge URL copied.")}
        >
          {copiedKey === `${username}:url` ? <CheckIcon size={14} /> : <LinkIcon size={14} />}
          URL
        </button>
      </div>
    </article>
  );
}
