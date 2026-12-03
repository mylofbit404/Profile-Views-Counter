"use client";

import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from "react";
import { COLOR_PRESETS, normalizeColor } from "@/lib/badge/colors";
import {
  formatCount,
  isValidUsername,
  normalizeUsername,
  parseBase,
  USERNAME_ERROR,
  usernameError,
} from "@/lib/badge/format";
import type { BadgeStyle } from "@/lib/badge/render";
import type { GeneratorSettings } from "@/lib/settings";
import {
  DEFAULT_LABEL,
  htmlEmbed,
  markdownEmbed,
  previewBadgeUrl,
  publicBadgeUrl,
  type BadgeSettings,
} from "@/lib/url";
import { BadgeCard } from "./badge-card";
import {
  ArrowUpRightIcon,
  CheckIcon,
  CloseIcon,
  CopyIcon,
  PlusIcon,
  RefreshIcon,
} from "./icons";

type GeneratorProps = {
  initialSettings: GeneratorSettings;
  baseUrl: string;
};

type StatsResponse = {
  ok: boolean;
  error?: string;
  status?: { backend: string; persistent: boolean };
  users?: Array<{ username: string; count: number }>;
};

type EmbedTab = "html" | "markdown" | "url";
type Toast = { message: string; tone: "ok" | "error" };

const MAX_ACCOUNTS = 12;
const STYLE_OPTIONS: Array<{ value: BadgeStyle; label: string; note?: string }> = [
  { value: "flat", label: "Flat" },
  { value: "flat-square", label: "Flat square" },
  { value: "plastic", label: "Plastic" },
  { value: "for-the-badge", label: "For the badge" },
  { value: "pixel", label: "Pixel", note: "1 x 1" },
];

function cleanToken(value: string): string {
  return normalizeUsername(
    value
      .replace(/^https?:\/\/(www\.)?github\.com\//i, "")
      .replace(/\/.*$/, "")
      .replace(/^@/, ""),
  );
}

function tokenList(value: string): string[] {
  return [...new Set(value.split(/[\s,]+/).map(cleanToken).filter(Boolean))];
}

function storeLabel(status: { backend: string } | null): string {
  if (!status) return "Waiting for counts";
  if (status.backend === "upstash") return "Redis";
  if (status.backend === "file") return "Local file";
  return "Memory";
}

function SwatchCheck({ light }: { light: boolean }) {
  return <CheckIcon size={12} style={{ color: light ? "#151515" : "#ffffff" }} />;
}

function StyleSample({ style, color }: { style: BadgeStyle; color: string }) {
  if (style === "pixel") {
    return (
      <span className="style-sample style-sample-pixel" aria-hidden="true">
        <span className="style-sample-pixel-dot" />
      </span>
    );
  }

  return (
    <span className={`style-sample style-sample-${style}`} aria-hidden="true">
      <span className="style-sample-label">
        {style === "for-the-badge" ? "PROFILE" : "Profile"}
      </span>
      <span className="style-sample-value" style={{ backgroundColor: `#${color}` }}>
        1.2K
      </span>
    </span>
  );
}

export function Generator({ initialSettings, baseUrl }: GeneratorProps) {
  const [usernames, setUsernames] = useState(initialSettings.usernames);
  const [color, setColor] = useState(initialSettings.color);
  const [colorInput, setColorInput] = useState(`#${initialSettings.color}`);
  const [style, setStyle] = useState<BadgeStyle>(initialSettings.style);
  const [label, setLabel] = useState(initialSettings.label);
  const [base, setBase] = useState(initialSettings.base);
  const [abbreviated, setAbbreviated] = useState(initialSettings.abbreviated);
  const [draft, setDraft] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const [counts, setCounts] = useState<Record<string, number>>({});
  const countsRef = useRef<Record<string, number>>({});
  const [statsState, setStatsState] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [storeStatus, setStoreStatus] = useState<{ backend: string; persistent: boolean } | null>(
    null,
  );
  const [lastSynced, setLastSynced] = useState<Date | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [imageVersion, setImageVersion] = useState(0);
  const [pendingUser, setPendingUser] = useState<string | null>(null);

  const [previewTheme, setPreviewTheme] = useState<"light" | "dark">("light");
  const [zoom, setZoom] = useState<1 | 2>(2);
  const [embedTab, setEmbedTab] = useState<EmbedTab>("html");

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const usernameInputId = useId();
  const colorInputId = useId();
  const colorPickId = useId();
  const labelInputId = useId();
  const baseInputId = useId();
  const usernameHelpId = useId();
  const baseHelpId = useId();
  const embedPanelId = useId();
  const embedTabId = useId();

  const baseParsed = parseBase(base);
  const baseValid = baseParsed.error === null;
  const effectiveLabel = label;
  const validUsernames = useMemo(() => usernames.filter(isValidUsername), [usernames]);
  const usernamesKey = validUsernames.join(",");
  const colorError =
    colorInput.trim() !== "" && normalizeColor(colorInput) === null
      ? "Use a 3 or 6 digit hex value, or a named badge color."
      : null;
  const selectedPreset = COLOR_PRESETS.find((preset) => preset.hex === color);

  const badgeSettings: BadgeSettings = {
    color,
    style,
    label: effectiveLabel,
    base: baseValid ? baseParsed.value : 0,
    abbreviated,
  };

  useEffect(() => {
    countsRef.current = counts;
  }, [counts]);

  useEffect(() => {
    if (validUsernames.length === 0) {
      setStatsState("idle");
      setStoreStatus(null);
      return;
    }

    let cancelled = false;
    const controller = new AbortController();

    async function loadStats() {
      if (document.visibilityState === "hidden") return;
      setStatsState((current) => (current === "ready" ? "ready" : "loading"));
      try {
        const response = await fetch(
          `/api/stats?usernames=${encodeURIComponent(validUsernames.join(","))}`,
          { signal: controller.signal, cache: "no-store" },
        );
        const data = (await response.json()) as StatsResponse;
        if (!response.ok || !data.ok || !data.users) {
          throw new Error(data.error ?? "The counter did not return counts.");
        }

        if (cancelled) return;

        const next: Record<string, number> = {};
        for (const user of data.users) {
          next[user.username] = user.count;
        }

        const previous = countsRef.current;
        const changed = data.users.some(
          (user) =>
            previous[user.username] === undefined || previous[user.username] !== user.count,
        );
        if (changed) setImageVersion((version) => version + 1);

        countsRef.current = next;
        setCounts(next);
        if (data.status) setStoreStatus(data.status);
        setStatsState("ready");
        setLastSynced(new Date());
      } catch (error) {
        if (cancelled || (error as Error).name === "AbortError") return;
        setStatsState("error");
      }
    }

    const timer = setTimeout(loadStats, 180);
    const interval = setInterval(loadStats, 30000);

    return () => {
      cancelled = true;
      controller.abort();
      clearTimeout(timer);
      clearInterval(interval);
    };
  }, [usernamesKey, refreshKey]);

  useEffect(() => {
    const timer = setTimeout(() => {
      const params = new URLSearchParams();
      params.set("usernames", usernames.join(","));
      params.set("color", color);
      params.set("style", style);
      if (label !== DEFAULT_LABEL) {
        params.set("label", label);
      }
      if (baseValid && baseParsed.value > 0) {
        params.set("base", String(baseParsed.value));
      }
      if (abbreviated) {
        params.set("abbreviated", "true");
      }
      const next = `${window.location.pathname}?${params.toString()}${window.location.hash}`;
      if (`${window.location.pathname}${window.location.search}${window.location.hash}` !== next) {
        window.history.replaceState(null, "", next);
      }
    }, 450);

    return () => clearTimeout(timer);
  }, [usernames, color, style, label, base, abbreviated, baseValid, baseParsed.value]);

  useEffect(() => {
    return () => {
      if (copyTimer.current) clearTimeout(copyTimer.current);
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  function notify(message: string, tone: "ok" | "error" = "ok") {
    setToast({ message, tone });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2800);
  }

  async function copyToClipboard(text: string): Promise<void> {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return;
    }

    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const copied = document.execCommand("copy");
    textarea.remove();
    if (!copied) throw new Error("Copy command failed.");
  }

  async function copy(text: string, key: string, message: string) {
    try {
      await copyToClipboard(text);
      setCopiedKey(key);
      notify(message, "ok");
      if (copyTimer.current) clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      notify("Copy failed. Select the text and copy it manually.", "error");
    }
  }

  function addAccounts() {
    const tokens = tokenList(draft);
    if (tokens.length === 0) {
      setFormError("Enter a GitHub username.");
      return;
    }

    const invalid = tokens.filter((token) => !isValidUsername(token));
    const invalidMessage =
      invalid.length > 0 ? (usernameError(invalid[0] ?? "") ?? USERNAME_ERROR) : null;
    const remaining = MAX_ACCOUNTS - usernames.length;
    const additions = tokens
      .filter(isValidUsername)
      .filter((token) => !usernames.includes(token))
      .slice(0, Math.max(0, remaining));

    if (additions.length > 0) {
      setUsernames((current) => [...current, ...additions]);
      setDraft("");
      setFormError(
        invalidMessage ??
          (additions.length < tokens.filter(isValidUsername).length
            ? "Some accounts were already added or the limit was reached."
            : null),
      );
      window.requestAnimationFrame(() => inputRef.current?.focus());
      return;
    }

    if (invalidMessage) {
      setFormError(invalidMessage);
      return;
    }

    setFormError(
      remaining <= 0
        ? `Up to ${MAX_ACCOUNTS} accounts can be previewed at once.`
        : "That account is already in the list.",
    );
    setDraft("");
    window.requestAnimationFrame(() => inputRef.current?.focus());
  }

  function removeAccount(username: string) {
    setUsernames((current) => current.filter((value) => value !== username));
    setCounts((current) => {
      if (!(username in current)) return current;
      const next = { ...current };
      delete next[username];
      countsRef.current = next;
      return next;
    });
    setFormError(null);
  }

  function chooseColor(value: string) {
    const normalized = normalizeColor(value);
    if (!normalized) return;
    setColor(normalized);
    setColorInput(`#${normalized}`);
  }

  function submitColor() {
    const normalized = normalizeColor(colorInput);
    if (normalized) {
      chooseColor(normalized);
    } else if (colorInput.trim() === "") {
      setColorInput(`#${color}`);
    }
  }

  async function testView(username: string) {
    setPendingUser(username);
    try {
      const response = await fetch("/api/views", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username }),
      });
      const data = (await response.json()) as StatsResponse;
      if (!response.ok || !data.ok || !data.users?.[0]) {
        throw new Error(data.error ?? "The view was not added.");
      }

      const nextCount = data.users[0].count;
      setCounts((current) => {
        const next = { ...current, [username]: nextCount };
        countsRef.current = next;
        return next;
      });
      if (data.status) setStoreStatus(data.status);
      setImageVersion((version) => version + 1);
      setLastSynced(new Date());
      setStatsState("ready");
      notify(`Added one view to ${username}.`, "ok");
    } catch {
      notify("Could not add a test view. Try again.", "error");
      setStatsState("error");
    } finally {
      setPendingUser(null);
    }
  }

  function useExampleAccount() {
    if (!usernames.includes("nashzhee404") && usernames.length < MAX_ACCOUNTS) {
      setUsernames((current) => [...current, "nashzhee404"]);
    }
    inputRef.current?.focus();
  }

  const embeds = validUsernames.map((username) => {
    const url = publicBadgeUrl(baseUrl, { ...badgeSettings, username });
    const alt = `${badgeSettings.label.trim() || DEFAULT_LABEL} for ${username}`;
    return {
      username,
      url,
      alt,
      html: htmlEmbed(url, alt),
      markdown: markdownEmbed(url, alt),
    };
  });

  const htmlSnippet = embeds.map((embed) => embed.html).join("\n");
  const markdownSnippet = embeds.map((embed) => embed.markdown).join("\n");
  const urlSnippet = embeds.map((embed) => embed.url).join("\n");
  const embedSnippet =
    embedTab === "html" ? htmlSnippet : embedTab === "markdown" ? markdownSnippet : urlSnippet;
  const embedTabLabel =
    embedTab === "html" ? "HTML" : embedTab === "markdown" ? "Markdown" : "URL";
  const copyLabel =
    embedTab === "url" && embeds.length > 1
      ? "Copy URLs"
      : embedTab === "html" && embeds.length > 1
        ? "Copy all HTML"
        : `Copy ${embedTabLabel}`;

  const statusLabel =
    statsState === "error"
      ? "Sync error"
      : statsState === "loading"
        ? "Syncing"
        : statsState === "ready"
          ? "Live"
          : "Waiting";

  const countLabel =
    validUsernames.length === 0
      ? "No accounts"
      : `${validUsernames.length} ${validUsernames.length === 1 ? "badge" : "badges"}`;

  const syncedLabel = lastSynced
    ? `Synced ${lastSynced.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
    : "Waiting for first sync";

  return (
    <div
      className="generator"
      id="generator"
      style={{ "--accent": `#${color}` } as CSSProperties}
    >
      <form
        className="controls"
        onSubmit={(event) => {
          event.preventDefault();
          addAccounts();
        }}
        noValidate
      >
        <div className="panel-head">
          <p className="section-kicker">Badge settings</p>
          <p className="panel-hint">Every change renders in the preview.</p>
        </div>

        <fieldset className="field-group">
          <legend>GitHub accounts</legend>
          <div className="account-chips">
            {usernames.map((username) => (
              <span className="account-chip" key={username}>
                <span className="account-chip-at" aria-hidden="true">
                  @
                </span>
                {username}
                <button
                  type="button"
                  className="account-chip-remove"
                  onClick={() => removeAccount(username)}
                  aria-label={`Remove ${username}`}
                >
                  <CloseIcon size={12} />
                </button>
              </span>
            ))}
            {usernames.length === 0 && (
              <span className="account-chip-empty">No accounts added yet.</span>
            )}
          </div>

          <div className="username-row">
            <label className="sr-only" htmlFor={usernameInputId}>
              Add a GitHub username
            </label>
            <div className={`input-shell ${formError ? "has-error" : ""}`}>
              <span className="input-prefix" aria-hidden="true">
                @
              </span>
              <input
                ref={inputRef}
                id={usernameInputId}
                className="text-input username-input"
                value={draft}
                onChange={(event) => {
                  setDraft(event.target.value);
                  if (formError) setFormError(null);
                }}
                onKeyDown={(event) => {
                  if (event.nativeEvent.isComposing) return;
                  if (event.key === "Enter" || event.key === "," || event.key === " ") {
                    event.preventDefault();
                    addAccounts();
                  }
                  if (event.key === "Backspace" && draft === "" && usernames.length > 0) {
                    removeAccount(usernames[usernames.length - 1] ?? "");
                  }
                }}
                placeholder="github-login"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                aria-describedby={usernameHelpId}
                aria-invalid={Boolean(formError)}
                disabled={usernames.length >= MAX_ACCOUNTS}
              />
            </div>
            <button
              type="button"
              className="button button-dark add-button"
              onClick={addAccounts}
              disabled={usernames.length >= MAX_ACCOUNTS}
            >
              <PlusIcon size={15} />
              Add
            </button>
          </div>
          <p className="field-help" id={usernameHelpId}>
            Add up to {MAX_ACCOUNTS} accounts. Each one gets its own counter and embed.
          </p>
          {formError && (
            <p className="field-error" role="alert">
              {formError}
            </p>
          )}
        </fieldset>

        <fieldset className="field-group">
          <legend>Style</legend>
          <div className="style-grid">
            {STYLE_OPTIONS.map((option) => (
              <label
                className={`style-option ${style === option.value ? "is-selected" : ""}`}
                key={option.value}
              >
                <input
                  type="radio"
                  name="badge-style"
                  value={option.value}
                  checked={style === option.value}
                  onChange={() => setStyle(option.value)}
                  className="sr-only"
                />
                <span className="style-option-body">
                  <StyleSample style={option.value} color={color} />
                  <span className="style-option-name">
                    {option.label}
                    {option.note && <span className="style-option-note">{option.note}</span>}
                  </span>
                  {style === option.value && (
                    <span className="style-option-check" aria-hidden="true">
                      <CheckIcon size={12} />
                    </span>
                  )}
                </span>
              </label>
            ))}
          </div>
          {style === "pixel" && (
            <p className="field-help">
              Pixel mode returns a 1 x 1 SVG. The counter still increments, but nothing visible is
              rendered on the profile.
            </p>
          )}
        </fieldset>

        <fieldset className="field-group">
          <legend>Color</legend>
          <div className="color-row">
            <div className="swatches" role="group" aria-label="Badge color presets">
              {COLOR_PRESETS.map((preset) => {
                const selected = preset.hex === color;
                const light = ["dfb317", "00ffaa", "44cc11", "97ca00", "a4a61d"].includes(
                  preset.hex,
                );
                return (
                  <button
                    key={preset.name}
                    type="button"
                    className={`swatch ${selected ? "is-selected" : ""}`}
                    style={{ backgroundColor: `#${preset.hex}`, color: light ? "#151515" : "#fff" }}
                    onClick={() => chooseColor(preset.hex)}
                    aria-label={`${preset.name}, #${preset.hex}`}
                    aria-pressed={selected}
                    title={`${preset.name} / #${preset.hex}`}
                  >
                    {selected && <SwatchCheck light={light} />}
                  </button>
                );
              })}
            </div>
            <div className="color-custom">
              <label className="color-custom-label" htmlFor={colorInputId}>
                Custom
              </label>
              <div className={`input-shell color-input-shell ${colorError ? "has-error" : ""}`}>
                <span className="input-prefix" aria-hidden="true">
                  #
                </span>
                <input
                  id={colorInputId}
                  className="text-input color-input"
                  value={colorInput.replace(/^#/, "")}
                  onChange={(event) => {
                    setColorInput(`#${event.target.value.replace(/^#/, "")}`);
                  }}
                  onBlur={submitColor}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      submitColor();
                    }
                  }}
                  maxLength={7}
                  autoComplete="off"
                  spellCheck={false}
                  aria-invalid={Boolean(colorError)}
                />
              </div>
              <label className="native-color-label" htmlFor={colorPickId}>
                <span className="sr-only">Pick a custom color</span>
                <input
                  id={colorPickId}
                  type="color"
                  className="native-color"
                  value={`#${color.toLowerCase()}`}
                  onChange={(event) => chooseColor(event.target.value)}
                />
              </label>
            </div>
          </div>
          <div className="color-caption">
            <span className="color-caption-dot" style={{ backgroundColor: `#${color}` }} />
            <span>{selectedPreset ? selectedPreset.name : "Custom"}</span>
            <code>#{color}</code>
          </div>
          {colorError && (
            <p className="field-error" role="alert">
              {colorError}
            </p>
          )}
        </fieldset>

        <div className="field-group">
          <label className="field-label" htmlFor={labelInputId}>
            Label
          </label>
          <input
            id={labelInputId}
            className="text-input full-input"
            value={label}
            onChange={(event) => setLabel(event.target.value)}
            placeholder={DEFAULT_LABEL}
            maxLength={32}
            autoComplete="off"
          />
          <p className="field-help">Clear the label to render the value on its own.</p>
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor={baseInputId}>
            Base number
          </label>
          <input
            id={baseInputId}
            className={`text-input full-input ${baseParsed.error ? "has-error" : ""}`}
            value={base}
            onChange={(event) => setBase(event.target.value)}
            placeholder="0"
            inputMode="numeric"
            autoComplete="off"
            aria-invalid={Boolean(baseParsed.error)}
            aria-describedby={baseHelpId}
          />
          <p className="field-help" id={baseHelpId}>
            Added to the stored count. Use it when moving an existing counter.
          </p>
          {baseParsed.error && (
            <p className="field-error" role="alert">
              {baseParsed.error}
            </p>
          )}
        </div>

        <div className="field-group field-group-last">
          <label className="switch-row">
            <span className="switch-copy">
              <span className="field-label">Abbreviate counts</span>
              <span className="field-help">
                Show 12.3K instead of 12,345.
              </span>
            </span>
            <span className="switch-control">
              <input
                type="checkbox"
                className="switch-input"
                checked={abbreviated}
                onChange={(event) => setAbbreviated(event.target.checked)}
              />
              <span className="switch-track" aria-hidden="true">
                <span className="switch-thumb" />
              </span>
            </span>
          </label>
        </div>
      </form>

      <aside className="preview-panel" aria-labelledby="preview-heading">
        <div className="preview-head">
          <div>
            <p className="section-kicker">Live preview</p>
            <h2 id="preview-heading">{countLabel}</h2>
          </div>
          <div className={`live-state live-${statsState}`} aria-live="polite">
            <span className="live-dot" aria-hidden="true" />
            <span>{statusLabel}</span>
          </div>
        </div>

        <div className="preview-toolbar">
          <div className="segmented" role="group" aria-label="Preview background">
            <button
              type="button"
              className={previewTheme === "light" ? "is-active" : ""}
              aria-pressed={previewTheme === "light"}
              onClick={() => setPreviewTheme("light")}
            >
              Light
            </button>
            <button
              type="button"
              className={previewTheme === "dark" ? "is-active" : ""}
              aria-pressed={previewTheme === "dark"}
              onClick={() => setPreviewTheme("dark")}
            >
              Dark
            </button>
          </div>
          <div className="segmented" role="group" aria-label="Preview scale">
            <button
              type="button"
              className={zoom === 1 ? "is-active" : ""}
              aria-pressed={zoom === 1}
              onClick={() => setZoom(1)}
            >
              1x
            </button>
            <button
              type="button"
              className={zoom === 2 ? "is-active" : ""}
              aria-pressed={zoom === 2}
              onClick={() => setZoom(2)}
            >
              2x
            </button>
          </div>
          <button
            type="button"
            className="button button-quiet button-small refresh-button"
            onClick={() => setRefreshKey((key) => key + 1)}
            aria-label="Refresh counts"
          >
            <RefreshIcon size={14} />
            Refresh
          </button>
        </div>

        {storeStatus && !storeStatus.persistent && (
          <div className="storage-note" role="note">
            <strong>Temporary storage.</strong> Counts reset when this instance restarts. Set{" "}
            <code>UPSTASH_REDIS_REST_URL</code> and <code>UPSTASH_REDIS_REST_TOKEN</code> to keep
            them.
          </div>
        )}

        <div className={`preview-surface preview-${previewTheme}`}>
          {validUsernames.length === 0 ? (
            <div className="preview-empty">
              <div className="empty-badge" aria-hidden="true">
                <span className="empty-badge-label">Profile views</span>
                <span className="empty-badge-value" />
              </div>
              <h3>Add an account to start.</h3>
              <p>
                The badge renders from this deployment. Add one username, or load the example to
                see the full workflow.
              </p>
              <div className="empty-actions">
                <button type="button" className="button button-dark" onClick={useExampleAccount}>
                  Use nashzhee404
                </button>
                <button
                  type="button"
                  className="text-button"
                  onClick={() => inputRef.current?.focus()}
                >
                  Type a username
                </button>
              </div>
            </div>
          ) : (
            validUsernames.map((username) => (
              <BadgeCard
                key={username}
                username={username}
                count={counts[username]}
                settings={badgeSettings}
                baseUrl={baseUrl}
                previewUrl={previewBadgeUrl(
                  { ...badgeSettings, username },
                  imageVersion,
                )}
                zoom={zoom}
                pending={pendingUser === username}
                copiedKey={copiedKey}
                onCopy={copy}
                onNotify={notify}
                onRemove={() => removeAccount(username)}
                onTestView={() => testView(username)}
              />
            ))
          )}
        </div>

        <div className="preview-foot">
          <span>{syncedLabel}</span>
          <span>{storeLabel(storeStatus)}</span>
          <span>Preview reads do not increment.</span>
        </div>

        <div className="embed-panel">
          <div className="embed-head">
            <div>
              <p className="section-kicker">Embed</p>
              <h3>Paste it into your profile README.</h3>
            </div>
            <div className="embed-tabs" role="tablist" aria-label="Embed format">
              {(["html", "markdown", "url"] as const).map((tab, index, tabs) => (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  id={`${embedTabId}-${tab}`}
                  aria-selected={embedTab === tab}
                  aria-controls={embedPanelId}
                  tabIndex={embedTab === tab ? 0 : -1}
                  className={embedTab === tab ? "is-active" : ""}
                  onClick={() => setEmbedTab(tab)}
                  onKeyDown={(event) => {
                    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
                    event.preventDefault();
                    const step = event.key === "ArrowRight" ? 1 : -1;
                    const next = tabs[(index + step + tabs.length) % tabs.length] ?? tab;
                    setEmbedTab(next);
                    document.getElementById(`${embedTabId}-${next}`)?.focus();
                  }}
                >
                  {tab === "html" ? "HTML" : tab === "markdown" ? "Markdown" : "URL"}
                </button>
              ))}
            </div>
          </div>

          {embeds.length === 0 ? (
            <p className="embed-empty">Add a GitHub account to generate embed code.</p>
          ) : (
            <div
              className="embed-code-wrap"
              role="tabpanel"
              id={embedPanelId}
              aria-labelledby={`${embedTabId}-${embedTab}`}
              tabIndex={0}
            >
              <div className="embed-code-head">
                <span>
                  {embedTabLabel} {embeds.length > 1 ? `for ${embeds.length} accounts` : "snippet"}
                </span>
                <button
                  type="button"
                  className="button button-code button-small"
                  onClick={() =>
                    copy(
                      embedSnippet,
                      `embed:${embedTab}`,
                      `${embedTabLabel} ${embeds.length > 1 ? "snippets" : "snippet"} copied.`,
                    )
                  }
                >
                  {copiedKey === `embed:${embedTab}` ? (
                    <CheckIcon size={14} />
                  ) : (
                    <CopyIcon size={14} />
                  )}
                  {copiedKey === `embed:${embedTab}` ? "Copied" : copyLabel}
                </button>
              </div>
              <pre className="embed-code">
                <code>{embedSnippet}</code>
              </pre>
            </div>
          )}

          <p className="embed-origin">
            Public origin <code>{baseUrl}</code>
          </p>
        </div>
      </aside>

      <div className="toast-region" aria-live="polite" aria-atomic="true">
        {toast && (
          <div className={`toast toast-${toast.tone}`}>
            {toast.tone === "ok" ? <CheckIcon size={15} /> : <CloseIcon size={15} />}
            <span>{toast.message}</span>
          </div>
        )}
      </div>
    </div>
  );
}
