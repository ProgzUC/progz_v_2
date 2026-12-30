import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useAdminTheme } from "../../context/AdminThemeContext";
import { useAdminDashboard } from "../../../hooks/useAdminStats";
import { useOperationalSummary } from "../../../hooks/useReports";
import {
  createAnnouncement,
  deleteAnnouncement,
  fetchAdminAnnouncements,
  fetchAnnouncementRecipients,
  updateAnnouncement,
} from "../../../api/adminApi";
import { showError, showSuccess } from "../../../utils/toast";
import {
  useNotificationPrefs,
  useUpdateNotificationPrefs,
} from "../../../hooks/useNotifications";
import AppSelect from "../../../components/common/AppSelect/AppSelect";
import { fetchGoogleOAuthStatus, startGoogleOAuth } from "../../../api/googleApi";
import "../../../components/common/GoogleConnectCard/GoogleConnectCard.css";
import "./Settings.css";

const NAV_GROUPS = [
  {
    id: "look",
    label: "Look and feel",
    items: [
      { id: "appearance", label: "Appearance", icon: "bi-palette2", desc: "Theme, accent, layout" },
      { id: "branding", label: "Branding", icon: "bi-award", desc: "Academy name and logo" },
      { id: "announcements", label: "Announcements", icon: "bi-megaphone", desc: "Portal-wide notices" },
    ],
  },
  {
    id: "learning",
    label: "Learning",
    items: [
      { id: "defaults", label: "Batch and course defaults", icon: "bi-sliders", desc: "Starting rules for new batches" },
      { id: "notifications", label: "Notifications", icon: "bi-bell", desc: "Email and in-app alerts" },
    ],
  },
  {
    id: "integrations",
    label: "Integrations",
    items: [
      { id: "google", label: "Google Meet", icon: "bi-camera-video", desc: "Meet links, co-host, recordings" },
    ],
  },
];

const MODE_OPTIONS = [
  { id: "light", label: "Light", description: "Bright surfaces for daytime", icon: "bi-sun-fill" },
  { id: "dark", label: "Dark", description: "Low-glare panels for long sessions", icon: "bi-moon-stars-fill" },
  { id: "system", label: "Match device", description: "Follows your OS setting", icon: "bi-laptop" },
];

const CORNER_OPTIONS = [
  { id: "sharp", label: "Sharp" },
  { id: "rounded", label: "Rounded" },
  { id: "soft", label: "Soft" },
];

const DENSITY_OPTIONS = [
  { id: "comfortable", label: "Comfortable" },
  { id: "compact", label: "Compact" },
];

const AUDIENCE_OPTIONS = [
  { id: "custom", label: "Specific emails" },
  { id: "students", label: "Students" },
  { id: "trainers", label: "Trainers" },
  { id: "all", label: "Everyone" },
];

function ThemePreview({ mode, resolvedMode, accent, accents, accentGradient }) {
  const { stats, isLoading } = useAdminDashboard();
  const { data: ops } = useOperationalSummary();
  const preset = accents.find((a) => a.id === accent);
  const gradient = accentGradient || preset?.gradient;
  const label = mode === "system" ? "System" : mode === "dark" ? "Dark" : "Light";
  const accentLabel = accent === "custom" ? "Custom" : preset?.label;

  const students = stats?.students ?? 0;
  const batches = stats?.totalBatches ?? stats?.batches ?? 0;
  const attendance =
    ops?.totalSessionsConducted > 0 ? `${ops.overallAttendanceRate ?? 0}%` : "—";

  const previewStats = [
    { name: "Students", value: isLoading ? "…" : students },
    { name: "Batches", value: isLoading ? "…" : batches },
    { name: "Attendance", value: isLoading ? "…" : attendance },
  ];

  return (
    <div className={`as-preview ${resolvedMode === "dark" ? "is-dark" : ""}`}>
      <div className="as-preview-top">
        <span>Live preview</span>
        <strong>
          {label} · {accentLabel}
        </strong>
      </div>
      <div className="as-preview-board">
        <div className="as-preview-stats">
          {previewStats.map((item) => (
            <div key={item.name} className="as-preview-stat">
              <em>{item.name}</em>
              <strong>{item.value}</strong>
            </div>
          ))}
        </div>
        <div className="as-preview-chart" style={{ background: gradient }} aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
          <span />
        </div>
      </div>
    </div>
  );
}

function Toggle({ checked, onChange, label, description }) {
  return (
    <label className="as-toggle-row">
      <span>
        <strong>{label}</strong>
        {description ? <em>{description}</em> : null}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        className={`as-switch ${checked ? "is-on" : ""}`}
        onClick={() => onChange(!checked)}
      >
        <span />
      </button>
    </label>
  );
}

function AppearancePanel() {
  const {
    mode,
    resolvedMode,
    accent,
    accents,
    accentGradient,
    customPrimary,
    customBright,
    corners,
    density,
    setMode,
    setAccent,
    setCustomAccent,
    setCorners,
    setDensity,
  } = useAdminTheme();

  return (
    <div className="as-panel-stack">
      <ThemePreview
        mode={mode}
        resolvedMode={resolvedMode}
        accent={accent}
        accents={accents}
        accentGradient={accentGradient}
      />

      <section className="as-block">
        <header className="as-block-head">
          <h2>Mode</h2>
          <p>Choose how the admin portal looks during the day and night.</p>
        </header>
        <div className="as-mode-grid" role="radiogroup" aria-label="Color mode">
          {MODE_OPTIONS.map((option) => {
            const selected = mode === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={selected}
                className={`as-choice-card ${selected ? "is-selected" : ""}`}
                onClick={() => setMode(option.id)}
              >
                <span className="as-choice-icon" data-mode={option.id}>
                  <i className={`bi ${option.icon}`} aria-hidden="true" />
                </span>
                <span className="as-choice-copy">
                  <strong>{option.label}</strong>
                  <span>{option.description}</span>
                </span>
                {selected ? <i className="bi bi-check-circle-fill as-check" aria-hidden="true" /> : null}
              </button>
            );
          })}
        </div>
      </section>

      <section className="as-block">
        <header className="as-block-head">
          <h2>Accent colour</h2>
          <p>Pick a preset, or build your own with two colours.</p>
        </header>
        <div className="as-accent-grid" role="radiogroup" aria-label="Accent colour">
          {accents.map((item) => {
            const selected = accent === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="radio"
                aria-checked={selected}
                className={`as-choice-card as-accent-card ${selected ? "is-selected" : ""}`}
                onClick={() => setAccent(item.id)}
              >
                <span className="as-swatch" style={{ background: item.gradient }} aria-hidden="true" />
                <span className="as-choice-copy">
                  <strong>{item.label}</strong>
                  <span>{item.description}</span>
                </span>
                {selected ? <i className="bi bi-check-circle-fill as-check" aria-hidden="true" /> : null}
              </button>
            );
          })}

          <button
            type="button"
            role="radio"
            aria-checked={accent === "custom"}
            className={`as-choice-card as-accent-card ${accent === "custom" ? "is-selected" : ""}`}
            onClick={() => setCustomAccent(customPrimary, customBright)}
          >
            <span
              className="as-swatch"
              style={{ background: accentGradient }}
              aria-hidden="true"
            />
            <span className="as-choice-copy">
              <strong>Custom</strong>
              <span>Your own primary + bright colours</span>
            </span>
            {accent === "custom" ? (
              <i className="bi bi-check-circle-fill as-check" aria-hidden="true" />
            ) : null}
          </button>
        </div>

        {accent === "custom" ? (
          <div className="as-custom-accent">
            <label className="as-color-field">
              <span>Deep / sidebar</span>
              <div className="as-color-row">
                <input
                  type="color"
                  value={customPrimary}
                  onChange={(e) => setCustomAccent(e.target.value, customBright)}
                  aria-label="Deep accent colour"
                />
                <input
                  type="text"
                  defaultValue={customPrimary}
                  key={`p-${customPrimary}`}
                  onBlur={(e) => setCustomAccent(e.target.value, customBright)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.currentTarget.blur();
                    }
                  }}
                  spellCheck={false}
                  aria-label="Deep accent hex"
                />
              </div>
            </label>
            <label className="as-color-field">
              <span>Bright / buttons</span>
              <div className="as-color-row">
                <input
                  type="color"
                  value={customBright}
                  onChange={(e) => setCustomAccent(customPrimary, e.target.value)}
                  aria-label="Bright accent colour"
                />
                <input
                  type="text"
                  defaultValue={customBright}
                  key={`b-${customBright}`}
                  onBlur={(e) => setCustomAccent(customPrimary, e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.currentTarget.blur();
                    }
                  }}
                  spellCheck={false}
                  aria-label="Bright accent hex"
                />
              </div>
            </label>
            <div className="as-custom-preview" aria-hidden="true">
              <span className="as-custom-preview-bar" style={{ background: accentGradient }} />
              <em>Soft shades generate automatically for the whole admin UI.</em>
            </div>
          </div>
        ) : null}
      </section>

      <section className="as-block">
        <header className="as-block-head">
          <h2>Layout feel</h2>
          <p>Tune corners and spacing across the admin UI.</p>
        </header>
        <div className="as-segment-row">
          <span className="as-segment-label">Corners</span>
          <div className="as-segment" role="radiogroup" aria-label="Corner style">
            {CORNER_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={corners === option.id}
                className={corners === option.id ? "is-selected" : ""}
                onClick={() => setCorners(option.id)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
        <div className="as-segment-row">
          <span className="as-segment-label">Density</span>
          <div className="as-segment" role="radiogroup" aria-label="Density">
            {DENSITY_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={density === option.id}
                className={density === option.id ? "is-selected" : ""}
                onClick={() => setDensity(option.id)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

function BrandingPanel() {
  const { branding, setBranding } = useAdminTheme();
  const [draft, setDraft] = useState(() => ({ ...branding }));
  const [dirty, setDirty] = useState(false);

  const brandingKey = JSON.stringify(branding || {});
  const [seenBrandingKey, setSeenBrandingKey] = useState(brandingKey);
  if (!dirty && brandingKey !== seenBrandingKey) {
    setSeenBrandingKey(brandingKey);
    setDraft({ ...branding });
  }

  const patchDraft = (patch) => {
    setDraft((prev) => ({ ...prev, ...patch }));
    setDirty(true);
  };

  const onLogoChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => {
      patchDraft({ logoDataUrl: String(reader.result || "") });
      event.target.value = "";
    };
    reader.readAsDataURL(file);
  };

  const saveChanges = () => {
    const next = {
      academyName: (draft.academyName || "").trim() || "ProgZ Academy",
      tagline: (draft.tagline || "").trim() || "Learn. Build. Grow.",
      supportEmail: (draft.supportEmail || "").trim(),
      logoDataUrl: draft.logoDataUrl || "",
    };
    setBranding(next);
    setDraft(next);
    setDirty(false);
    import("../../../utils/toast").then(({ showSuccess }) => {
      showSuccess("Branding saved");
    });
  };

  const discardChanges = () => {
    setDraft({ ...branding });
    setDirty(false);
  };

  return (
    <div className="as-panel-stack">
      <section className="as-block">
        <header className="as-block-head">
          <h2>Academy identity</h2>
          <p>Shown in the admin sidebar after you save.</p>
        </header>
        <div className="as-form-grid">
          <label className="as-field">
            <span>Academy name</span>
            <input
              value={draft.academyName}
              onChange={(e) => patchDraft({ academyName: e.target.value })}
              placeholder="ProgZ Academy"
            />
          </label>
          <label className="as-field">
            <span>Tagline</span>
            <input
              value={draft.tagline}
              onChange={(e) => patchDraft({ tagline: e.target.value })}
              placeholder="Learn. Build. Grow."
            />
          </label>
          <label className="as-field as-field-wide">
            <span>Support email</span>
            <input
              type="email"
              value={draft.supportEmail}
              onChange={(e) => patchDraft({ supportEmail: e.target.value })}
              placeholder="support@youracademy.com"
            />
          </label>
        </div>
      </section>

      <section className="as-block">
        <header className="as-block-head">
          <h2>Logo</h2>
          <p>Optional mark for the admin sidebar header.</p>
        </header>
        <div className="as-logo-row">
          <div className="as-logo-preview" aria-hidden="true">
            {draft.logoDataUrl ? (
              <img src={draft.logoDataUrl} alt="" />
            ) : (
              <i className="bi bi-image" />
            )}
          </div>
          <div className="as-logo-actions">
            <label className="as-btn as-btn-primary">
              Upload logo
              <input type="file" accept="image/*" hidden onChange={onLogoChange} />
            </label>
            {draft.logoDataUrl ? (
              <button type="button" className="as-btn" onClick={() => patchDraft({ logoDataUrl: "" })}>
                Remove
              </button>
            ) : null}
            <p>PNG or SVG works best. Keep it simple and square.</p>
          </div>
        </div>
      </section>

      <section className="as-block as-brand-preview-block">
        <header className="as-block-head">
          <h2>Sidebar preview</h2>
          <p>How the brand will look after save.</p>
        </header>
        <div className="as-brand-preview">
          <div className="as-brand-preview-mark">
            {draft.logoDataUrl ? (
              <img src={draft.logoDataUrl} alt="" />
            ) : (
              <img src="/admin/logo.png" alt="" />
            )}
          </div>
          <div>
            <strong>{draft.academyName || "ProgZ Academy"}</strong>
            <span>{draft.tagline || "Learn. Build. Grow."}</span>
          </div>
        </div>
      </section>

      <div className="as-save-bar">
        {dirty ? <span className="as-save-hint">Unsaved changes</span> : <span className="as-save-hint is-clean">All changes saved</span>}
        <div className="as-save-actions">
          <button type="button" className="as-btn" onClick={discardChanges} disabled={!dirty}>
            Discard
          </button>
          <button type="button" className="as-btn as-btn-primary" onClick={saveChanges} disabled={!dirty}>
            Save changes
          </button>
        </div>
      </div>
    </div>
  );
}

function AnnouncementsPanel() {
  const { branding } = useAdminTheme();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [audience, setAudience] = useState("custom");
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [recipientCount, setRecipientCount] = useState(null);

  const loadItems = async () => {
    const data = await fetchAdminAnnouncements();
    setItems(data?.items || []);
  };

  useEffect(() => {
    let cancelled = false;
    fetchAdminAnnouncements()
      .then((data) => {
        if (!cancelled) setItems(data?.items || []);
      })
      .catch(() => {
        if (!cancelled) setItems([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchAnnouncementRecipients(audience, email)
      .then((data) => {
        if (!cancelled) setRecipientCount(data?.count ?? 0);
      })
      .catch(() => {
        if (!cancelled) setRecipientCount(null);
      });
    return () => {
      cancelled = true;
    };
  }, [audience, email]);

  const publish = async () => {
    if (!title.trim()) return;
    if (audience === "custom" && !email.trim()) {
      showError("Add at least one email for a specific send");
      return;
    }

    setSending(true);
    try {
      const result = await createAnnouncement({
        title: title.trim(),
        body: body.trim(),
        audience,
        email: email.trim(),
        academyName: branding?.academyName || "ProgZ",
      });
      setTitle("");
      setBody("");
      setAudience("custom");
      showSuccess(result?.message || "Announcement published");
      await loadItems();
    } catch (err) {
      showError(err.response?.data?.message || err.message || "Couldn't publish the announcement. Try again.");
    } finally {
      setSending(false);
    }
  };

  const toggleActive = async (item) => {
    try {
      const result = await updateAnnouncement(item.id, { active: !item.active });
      showSuccess(result?.message || "Announcement updated");
      await loadItems();
    } catch (err) {
      showError(err.response?.data?.message || "Couldn't update the announcement. Try again.");
    }
  };

  const removeItem = async (item) => {
    try {
      await deleteAnnouncement(item.id);
      showSuccess("Announcement deleted");
      await loadItems();
    } catch (err) {
      showError(err.response?.data?.message || "Couldn't delete the announcement. Try again.");
    }
  };

  const canPublish = Boolean(title.trim()) && (audience !== "custom" || Boolean(email.trim()));

  return (
    <div className="as-panel-stack">
      <section className="as-block">
        <header className="as-block-head">
          <h2>New announcement</h2>
          <p>Publish a notice to the portal and email the selected audience.</p>
        </header>
        <div className="as-form-grid">
          <label className="as-field as-field-wide">
            <span>Title</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Holiday schedule update" />
          </label>
          <label className="as-field as-field-wide">
            <span>Message</span>
            <textarea
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Share what people need to know…"
            />
          </label>
          <label className="as-field">
            <span>Audience</span>
            <AppSelect
              value={audience}
              onChange={(e) => setAudience(e.target.value)}
              aria-label="Announcement audience"
              options={AUDIENCE_OPTIONS.map((opt) => ({ value: opt.id, label: opt.label }))}
            />
          </label>
          <label className="as-field">
            <span>{audience === "custom" ? "Email" : "Extra email (optional)"}</span>
            <input
              type="text"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="student@email.com, trainer@email.com"
              autoComplete="email"
            />
          </label>
        </div>
        <p className="as-help">
          {recipientCount == null
            ? "Publish sends email from ProgZ Academy and shows the notice in the portal."
            : `This will email ${recipientCount} recipient${recipientCount === 1 ? "" : "s"}.`}
        </p>
        <div className="as-block-actions">
          <button
            type="button"
            className="as-btn as-btn-primary"
            onClick={publish}
            disabled={sending || !canPublish}
          >
            {sending ? "Sending…" : "Publish announcement"}
          </button>
        </div>
      </section>

      <section className="as-block">
        <header className="as-block-head">
          <h2>Published</h2>
          <p>
            {loading
              ? "Loading…"
              : `${items.length} announcement${items.length === 1 ? "" : "s"}`}
          </p>
        </header>
        {loading ? (
          <div className="as-empty">Loading announcements…</div>
        ) : items.length === 0 ? (
          <div className="as-empty">No announcements yet. Publish one above.</div>
        ) : (
          <ul className="as-announce-list">
            {items.map((item) => (
              <li key={item.id} className={`as-announce-item ${item.active ? "" : "is-off"}`}>
                <div>
                  <strong>{item.title}</strong>
                  <p>{item.body || "No message body"}</p>
                  <span>
                    {AUDIENCE_OPTIONS.find((a) => a.id === item.audience)?.label || "Everyone"} ·{" "}
                    {item.createdAt ? new Date(item.createdAt).toLocaleDateString() : ""}
                    {item.emailStats?.total
                      ? ` · ${item.emailStats.sent}/${item.emailStats.total} emailed`
                      : item.emailStatus
                        ? ` · ${item.emailStatus}`
                        : ""}
                  </span>
                </div>
                <div className="as-announce-actions">
                  <button type="button" className="as-btn" onClick={() => toggleActive(item)}>
                    {item.active ? "Pause" : "Activate"}
                  </button>
                  <button type="button" className="as-btn as-btn-danger" onClick={() => removeItem(item)}>
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function DefaultsPanel() {
  const { prefs, setPrefs } = useAdminTheme();
  const [draft, setDraft] = useState(() => ({
    defaultBatchDurationMonths: prefs.defaultBatchDurationMonths,
    requireAttendance: prefs.requireAttendance,
    allowSelfEnroll: prefs.allowSelfEnroll,
  }));
  const [dirty, setDirty] = useState(false);

  const prefsKey = `${prefs.defaultBatchDurationMonths}|${prefs.requireAttendance}|${prefs.allowSelfEnroll}`;
  const [seenPrefsKey, setSeenPrefsKey] = useState(prefsKey);
  if (!dirty && prefsKey !== seenPrefsKey) {
    setSeenPrefsKey(prefsKey);
    setDraft({
      defaultBatchDurationMonths: prefs.defaultBatchDurationMonths,
      requireAttendance: prefs.requireAttendance,
      allowSelfEnroll: prefs.allowSelfEnroll,
    });
  }

  const patchDraft = (patch) => {
    setDraft((prev) => ({ ...prev, ...patch }));
    setDirty(true);
  };

  const saveChanges = () => {
    const next = {
      defaultBatchDurationMonths: Math.max(1, Math.min(24, Number(draft.defaultBatchDurationMonths) || 1)),
      requireAttendance: Boolean(draft.requireAttendance),
      allowSelfEnroll: Boolean(draft.allowSelfEnroll),
    };
    setPrefs(next);
    setDraft(next);
    setDirty(false);
    import("../../../utils/toast").then(({ showSuccess }) => {
      showSuccess("Defaults saved");
    });
  };

  const discardChanges = () => {
    setDraft({
      defaultBatchDurationMonths: prefs.defaultBatchDurationMonths,
      requireAttendance: prefs.requireAttendance,
      allowSelfEnroll: prefs.allowSelfEnroll,
    });
    setDirty(false);
  };

  return (
    <div className="as-panel-stack">
      <section className="as-block">
        <header className="as-block-head">
          <h2>New batch defaults</h2>
          <p>Applied when you create batches from the admin portal.</p>
        </header>
        <div className="as-form-grid">
          <label className="as-field">
            <span>Default batch duration (months)</span>
            <input
              type="number"
              min={1}
              max={24}
              value={draft.defaultBatchDurationMonths}
              onChange={(e) =>
                patchDraft({ defaultBatchDurationMonths: Math.max(1, Number(e.target.value) || 1) })
              }
            />
          </label>
        </div>
      </section>

      <section className="as-block">
        <header className="as-block-head">
          <h2>Enrollment rules</h2>
          <p>Starting behaviour for new batches and courses.</p>
        </header>
        <div className="as-toggle-list">
          <Toggle
            checked={draft.requireAttendance}
            onChange={(v) => patchDraft({ requireAttendance: v })}
            label="Require attendance tracking"
            description="New batches start with attendance enabled"
          />
          <Toggle
            checked={draft.allowSelfEnroll}
            onChange={(v) => patchDraft({ allowSelfEnroll: v })}
            label="Allow student self-enroll"
            description="Students can join open batches without admin enroll"
          />
        </div>
      </section>

      <div className="as-save-bar">
        {dirty ? (
          <span className="as-save-hint">Unsaved changes</span>
        ) : (
          <span className="as-save-hint is-clean">All changes saved</span>
        )}
        <div className="as-save-actions">
          <button type="button" className="as-btn" onClick={discardChanges} disabled={!dirty}>
            Discard
          </button>
          <button type="button" className="as-btn as-btn-primary" onClick={saveChanges} disabled={!dirty}>
            Save changes
          </button>
        </div>
      </div>
    </div>
  );
}

function NotificationsPanel() {
  const { setPrefs } = useAdminTheme();
  const { data, isLoading } = useNotificationPrefs(true);
  const updatePrefs = useUpdateNotificationPrefs();
  const serverPrefs = data?.prefs;
  const [draft, setDraft] = useState(null);
  const [dirty, setDirty] = useState(false);

  const serverPrefsKey = serverPrefs ? JSON.stringify(serverPrefs) : "";
  const [seenServerPrefsKey, setSeenServerPrefsKey] = useState("");
  if (!dirty && serverPrefsKey && serverPrefsKey !== seenServerPrefsKey) {
    setSeenServerPrefsKey(serverPrefsKey);
    setDraft({ ...serverPrefs });
  }

  const patchDraft = (patch) => {
    setDraft((prev) => ({ ...prev, ...patch }));
    setDirty(true);
  };

  const saveChanges = async () => {
    if (!draft) return;
    try {
      const saved = await updatePrefs.mutateAsync(draft);
      const next = saved?.prefs || draft;
      setDraft(next);
      setPrefs({
        emailDigest: Boolean(next.emailDigest),
        batchReminders: Boolean(next.classReminders),
        approvalAlerts: Boolean(next.approvalAlerts),
      });
      setDirty(false);
      showSuccess("Notification preferences saved");
    } catch (err) {
      showError(err.message || "Couldn't save the notification preferences. Try again.");
    }
  };

  const discardChanges = () => {
    setDraft(serverPrefs ? { ...serverPrefs } : null);
    setDirty(false);
  };

  if (isLoading || !draft) {
    return (
      <div className="as-panel-stack">
        <section className="as-block">
          <p>Loading alert preferences…</p>
        </section>
      </div>
    );
  }

  return (
    <div className="as-panel-stack">
      <section className="as-block">
        <header className="as-block-head">
          <h2>Delivery</h2>
          <p>Choose how you want to receive academy alerts.</p>
        </header>
        <div className="as-toggle-list">
          <Toggle
            checked={draft.inAppEnabled}
            onChange={(v) => patchDraft({ inAppEnabled: v })}
            label="In-app notifications"
            description="Show alerts in the bell on every admin page"
          />
          <Toggle
            checked={draft.emailEnabled}
            onChange={(v) => patchDraft({ emailEnabled: v })}
            label="Email notifications"
            description="Send matching alerts to your inbox"
          />
        </div>
      </section>

      <section className="as-block">
        <header className="as-block-head">
          <h2>Alert types</h2>
          <p>Turn individual event types on or off.</p>
        </header>
        <div className="as-toggle-list">
          <Toggle
            checked={draft.approvalAlerts}
            onChange={(v) => patchDraft({ approvalAlerts: v })}
            label="Approval alerts"
            description="New registrations waiting for review"
          />
          <Toggle
            checked={draft.batchAssignment}
            onChange={(v) => patchDraft({ batchAssignment: v })}
            label="Batch assignment"
            description="When students or trainers are added to a batch"
          />
          <Toggle
            checked={draft.classReminders}
            onChange={(v) => patchDraft({ classReminders: v })}
            label="Class reminders"
            description="Upcoming class and schedule nudges"
          />
          <Toggle
            checked={draft.attendanceWarnings}
            onChange={(v) => patchDraft({ attendanceWarnings: v })}
            label="Attendance warnings"
            description="Email/student alerts when attendance falls below 75% (not shown in admin bell)"
          />
          <Toggle
            checked={draft.adminEvents}
            onChange={(v) => patchDraft({ adminEvents: v })}
            label="Administrative events"
            description="Critical alerts like Zen sync failures"
          />
          <Toggle
            checked={draft.emailDigest}
            onChange={(v) => patchDraft({ emailDigest: v })}
            label="Daily & weekly digest"
            description="Daily 19:00 IST report plus Monday weekly email — does not appear in the bell"
          />
        </div>
      </section>

      <div className="as-save-bar">
        {dirty ? (
          <span className="as-save-hint">Unsaved changes</span>
        ) : (
          <span className="as-save-hint is-clean">All changes saved</span>
        )}
        <div className="as-save-actions">
          <button type="button" className="as-btn" onClick={discardChanges} disabled={!dirty}>
            Discard
          </button>
          <button
            type="button"
            className="as-btn as-btn-primary"
            onClick={saveChanges}
            disabled={!dirty || updatePrefs.isPending}
          >
            Save changes
          </button>
        </div>
      </div>
    </div>
  );
}

function GoogleMeetPanel() {
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetchGoogleOAuthStatus()
      .then(setStatus)
      .catch(() => setStatus({ connected: false, configured: false }));
  }, []);

  const ready = Boolean(status?.connected) && !status?.needsReconnect;

  const repairMeetAccess = async () => {
    try {
      setBusy(true);
      const data = await startGoogleOAuth("/admin/settings?section=google");
      if (!data?.url) throw new Error("Google login URL missing");
      window.location.href = data.url;
    } catch (error) {
      showError(error.response?.data?.message || error.message || "Couldn't repair the Meet access. Try again.");
      setBusy(false);
    }
  };

  return (
    <section className="google-connect-card">
      <div className="google-connect-copy">
        <h3>Google Meet</h3>
        <p>
          Admin login is enough. Batch create makes the Meet automatically, trainer joins
          as co-host with their login email, and recordings are saved after class. Admin
          does not join the class.
        </p>
        {ready ? (
          <p className="google-connect-status is-on">
            Ready for <strong>{status.googleEmail || status.expectedOrganizerEmail}</strong>
          </p>
        ) : (
          <p className="google-connect-status">Meet is not ready for this admin login yet.</p>
        )}
      </div>
      {!ready ? (
        <div className="google-connect-actions">
          <button
            type="button"
            className="google-connect-btn"
            onClick={repairMeetAccess}
            disabled={busy || status?.configured === false}
          >
            Repair Meet access
          </button>
        </div>
      ) : null}
    </section>
  );
}

const PANELS = {
  appearance: AppearancePanel,
  branding: BrandingPanel,
  announcements: AnnouncementsPanel,
  defaults: DefaultsPanel,
  notifications: NotificationsPanel,
  google: GoogleMeetPanel,
};

const TITLES = {
  appearance: ["Appearance", "Theme, accent colour, and layout feel"],
  branding: ["Branding", "Academy name, tagline, and logo"],
  announcements: ["Announcements", "Portal-wide notices for trainers and students"],
  defaults: ["Batch and course defaults", "Starting rules for new batches"],
  notifications: ["Notifications", "Email and alert preferences"],
  google: ["Google Meet", "Automatic Meet links, trainer co-host, and recordings"],
};

export default function Settings() {
  const [searchParams, setSearchParams] = useSearchParams();
  const sectionParam = searchParams.get("section");
  const [active, setActive] = useState(
    TITLES[sectionParam] ? sectionParam : "appearance"
  );
  const [query, setQuery] = useState("");

  if (TITLES[sectionParam] && sectionParam !== active) {
    setActive(sectionParam);
  }

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return NAV_GROUPS;
    return NAV_GROUPS.map((group) => ({
      ...group,
      items: group.items.filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          item.desc.toLowerCase().includes(q)
      ),
    })).filter((group) => group.items.length > 0);
  }, [query]);

  const filteredItems = useMemo(
    () => filteredGroups.flatMap((group) => group.items),
    [filteredGroups]
  );

  if (!filteredItems.some((item) => item.id === active) && filteredItems[0]) {
    setActive(filteredItems[0].id);
  }

  const selectSection = (id) => {
    setActive(id);
    setSearchParams({ section: id }, { replace: true });
  };

  const Panel = PANELS[active] || AppearancePanel;
  const [title, subtitle] = TITLES[active] || TITLES.appearance;

  return (
    <div className="pz-frame admin-settings-shell">
      <header className="as-page-head">
        <div className="as-page-head-text">
          <h1>Settings</h1>
          <p>Manage how the academy portal looks and behaves.</p>
        </div>
        <label className="as-search">
          <i className="bi bi-search" aria-hidden="true" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search settings"
            aria-label="Search settings"
          />
        </label>
      </header>

      <div className="as-layout">
        <aside className="as-nav" aria-label="Settings sections">
          {filteredGroups.length === 0 ? (
            <p className="as-nav-empty">No matching settings.</p>
          ) : (
            filteredGroups.map((group) => (
              <div key={group.id} className="as-nav-group">
                <p className="as-nav-group-label">{group.label}</p>
                <div className="as-nav-list" role="tablist" aria-orientation="vertical">
                  {group.items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={active === item.id}
                      className={`as-nav-item ${active === item.id ? "is-active" : ""}`}
                      onClick={() => selectSection(item.id)}
                    >
                      <i className={`bi ${item.icon}`} aria-hidden="true" />
                      <span className="as-nav-item-copy">
                        <strong>{item.label}</strong>
                        <em>{item.desc}</em>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ))
          )}
        </aside>

        <section className="as-main">
          <div className="as-main-title">
            <h2>{title}</h2>
            <p>{subtitle}</p>
          </div>

          <Panel />
        </section>
      </div>
    </div>
  );
}
