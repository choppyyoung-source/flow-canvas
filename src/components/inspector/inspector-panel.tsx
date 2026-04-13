"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { useProjectStore } from "@/store/project-store";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  X,
  Rows3,
  Columns3,
  Grid2X2,
  LayoutGrid,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignStartVertical,
  AlignCenterVertical,
  AlignEndVertical,
  Eye,
  Plus,
  ImageIcon,
  Upload,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  ChevronDown,
  Trash2,
} from "lucide-react";
import type { InspectedElement, PendingImageReplacement } from "@/lib/types";
import { ColorPicker as InspectorColorPicker } from "@/components/design-system/color-picker";

// ─── Linear Design Tokens (inline) ───

const L = {
  panelBg: "#0f1011",
  elevatedBg: "#191a1b",
  surfaceBg: "rgba(255,255,255,0.03)",
  surfaceHover: "rgba(255,255,255,0.05)",
  inputBg: "rgba(255,255,255,0.04)",
  inputBgHover: "rgba(255,255,255,0.06)",
  inputBgFocus: "rgba(255,255,255,0.08)",
  borderSubtle: "rgba(255,255,255,0.05)",
  borderDefault: "rgba(255,255,255,0.08)",
  borderFocus: "rgba(255,255,255,0.12)",
  textPrimary: "#f7f8f8",
  textSecondary: "#d0d6e0",
  textTertiary: "#8a8f98",
  textQuaternary: "#62666d",
  brand: "#5e6ad2",
  accent: "#7170ff",
  accentHover: "#828fff",
  radiusMicro: 2,
  radiusButton: 6,
  radiusCard: 8,
  radiusPanel: 12,
} as const;

// ─── Common web fonts ───

const FONT_LIST = [
  { name: "System Default", value: "system-ui, -apple-system, sans-serif" },
  { name: "Inter", value: "'Inter', sans-serif" },
  { name: "Roboto", value: "'Roboto', sans-serif" },
  { name: "Open Sans", value: "'Open Sans', sans-serif" },
  { name: "Lato", value: "'Lato', sans-serif" },
  { name: "Montserrat", value: "'Montserrat', sans-serif" },
  { name: "Poppins", value: "'Poppins', sans-serif" },
  { name: "Nunito", value: "'Nunito', sans-serif" },
  { name: "Raleway", value: "'Raleway', sans-serif" },
  { name: "DM Sans", value: "'DM Sans', sans-serif" },
  { name: "Plus Jakarta Sans", value: "'Plus Jakarta Sans', sans-serif" },
  { name: "Manrope", value: "'Manrope', sans-serif" },
  { name: "Geist", value: "'Geist', sans-serif" },
  { name: "SF Pro", value: "'-apple-system', 'SF Pro Display', sans-serif" },
  { name: "Georgia", value: "'Georgia', serif" },
  { name: "Playfair Display", value: "'Playfair Display', serif" },
  { name: "Merriweather", value: "'Merriweather', serif" },
  { name: "Lora", value: "'Lora', serif" },
  { name: "JetBrains Mono", value: "'JetBrains Mono', monospace" },
  { name: "Fira Code", value: "'Fira Code', monospace" },
  { name: "Source Code Pro", value: "'Source Code Pro', monospace" },
];

const FONT_WEIGHTS = [
  { label: "Thin", value: "100" },
  { label: "Extra Light", value: "200" },
  { label: "Light", value: "300" },
  { label: "Regular", value: "400" },
  { label: "Medium", value: "500" },
  { label: "Semi Bold", value: "600" },
  { label: "Bold", value: "700" },
  { label: "Extra Bold", value: "800" },
  { label: "Black", value: "900" },
];

// ─── Helpers ───

function parseNumeric(val: string): string {
  const n = parseFloat(val);
  if (isNaN(n)) return "0";
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

function parseColor(val: string): { hex: string; opacity: number } | null {
  if (!val || val === "transparent" || val === "rgba(0, 0, 0, 0)") return null;
  const m = val.match(/rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\s*\)/);
  if (m) {
    const hex = "#" + [m[1], m[2], m[3]].map(c => parseInt(c).toString(16).padStart(2, "0")).join("").toUpperCase();
    return { hex, opacity: Math.round((m[4] !== undefined ? parseFloat(m[4]) : 1) * 100) };
  }
  return { hex: val, opacity: 100 };
}

function hexToRgba(hex: string, opacity: number): string {
  const h = hex.replace("#", "");
  const r = parseInt(h.substring(0, 2), 16);
  const g = parseInt(h.substring(2, 4), 16);
  const b = parseInt(h.substring(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${opacity / 100})`;
}

function parseShadow(raw: string): { x: number; y: number; blur: number; spread: number; color: string; inset: boolean } | null {
  if (!raw || raw === "none") return null;
  const first = raw.split(/,(?![^(]*\))/).map(s => s.trim())[0];
  if (!first) return null;
  const inset = first.includes("inset");
  const cleaned = first.replace("inset", "").trim();
  let color = "rgba(0,0,0,0.25)";
  const rgbaMatch = cleaned.match(/rgba?\([^)]+\)/);
  const hexMatch = cleaned.match(/#[0-9a-fA-F]{3,8}/);
  if (rgbaMatch) color = rgbaMatch[0];
  else if (hexMatch) color = hexMatch[0];
  const nums = cleaned.replace(/rgba?\([^)]+\)/, "").replace(/#[0-9a-fA-F]{3,8}/, "").trim().split(/\s+/).map(s => parseFloat(s)).filter(n => !isNaN(n));
  return { x: nums[0] || 0, y: nums[1] || 0, blur: nums[2] || 0, spread: nums[3] || 0, color, inset };
}

function buildShadow(s: { x: number; y: number; blur: number; spread: number; color: string; inset: boolean }): string {
  return `${s.inset ? "inset " : ""}${s.x}px ${s.y}px ${s.blur}px ${s.spread}px ${s.color}`;
}

function getFontName(fontFamily: string): string {
  return fontFamily.split(",")[0]?.replace(/["']/g, "").trim() || "System";
}

function emitStyleChange(pageId: string, selector: string, cssProperty: string, value: string) {
  window.dispatchEvent(
    new CustomEvent("apply-style", {
      detail: { pageId, selector, property: cssProperty, value },
    })
  );
}

// ─── Reusable Styled Components ───

function EditableNum({
  label,
  value,
  cssProp,
  unit,
  selector,
  pageId,
}: {
  label: string;
  value: string;
  cssProp: string;
  unit?: string;
  selector: string;
  pageId: string;
}) {
  const applyStyleChange = useProjectStore((s) => s.applyStyleChange);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { setDraft(value); }, [value]);
  useEffect(() => { if (editing) inputRef.current?.select(); }, [editing]);

  const pushLive = useCallback((raw: string) => {
    const numVal = parseFloat(raw);
    if (isNaN(numVal)) return;
    let cssValue: string;
    if (cssProp === "opacity") {
      cssValue = String(Math.max(0, Math.min(100, numVal)) / 100);
    } else {
      cssValue = unit ? `${numVal}${unit}` : String(numVal);
    }
    applyStyleChange(pageId, selector, cssProp, cssValue);
    emitStyleChange(pageId, selector, cssProp, cssValue);
  }, [cssProp, unit, selector, pageId, applyStyleChange]);

  const commit = useCallback(() => {
    setEditing(false);
    const numVal = parseFloat(draft);
    if (isNaN(numVal)) { setDraft(value); return; }
    pushLive(draft);
  }, [draft, value, pushLive]);

  const handleChange = useCallback((newDraft: string) => {
    setDraft(newDraft);
    pushLive(newDraft);
  }, [pushLive]);

  return (
    <div className="flex items-center gap-1">
      {label && (
        <span
          className="text-[10px] w-5 shrink-0 text-right select-none"
          style={{ color: L.textQuaternary }}
        >
          {label}
        </span>
      )}
      {editing ? (
        <input
          ref={inputRef}
          type="text"
          value={draft}
          onChange={(e) => handleChange(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === "Enter") commit();
            if (e.key === "Escape") { setDraft(value); setEditing(false); }
            if (e.key === "ArrowUp") {
              const step = e.shiftKey ? 8 : 1;
              const next = String(Math.round((parseFloat(draft || "0") + step) / step) * step);
              handleChange(next);
              e.preventDefault();
            }
            if (e.key === "ArrowDown") {
              const step = e.shiftKey ? 8 : 1;
              const next = String(Math.round((parseFloat(draft || "0") - step) / step) * step);
              handleChange(next);
              e.preventDefault();
            }
          }}
          className="flex-1 font-mono tabular-nums text-xs outline-none w-full"
          style={{
            background: L.inputBgFocus,
            border: `1px solid ${L.accent}`,
            borderRadius: L.radiusButton,
            padding: "3px 8px",
            color: L.textPrimary,
          }}
        />
      ) : (
        <div
          className="flex-1 font-mono tabular-nums text-xs cursor-text transition-colors"
          style={{
            background: L.inputBg,
            borderRadius: L.radiusButton,
            padding: "4px 8px",
            color: L.textSecondary,
          }}
          onMouseEnter={(e) => { e.currentTarget.style.background = L.inputBgHover; }}
          onMouseLeave={(e) => { e.currentTarget.style.background = L.inputBg; }}
          onClick={() => setEditing(true)}
        >
          {value}
        </div>
      )}
    </div>
  );
}

function EditableColor({
  color,
  opacity,
  cssProp,
  selector,
  pageId,
}: {
  color: string;
  opacity: number;
  cssProp: string;
  selector: string;
  pageId: string;
}) {
  const applyStyleChange = useProjectStore((s) => s.applyStyleChange);

  const handleColorChange = useCallback(
    (_name: string, newHex: string) => {
      const cssValue = hexToRgba(newHex, opacity);
      applyStyleChange(pageId, selector, cssProp, cssValue);
      emitStyleChange(pageId, selector, cssProp, cssValue);
    },
    [opacity, cssProp, selector, pageId, applyStyleChange]
  );

  return (
    <div className="flex items-center gap-2 py-0.5">
      <InspectorColorPicker name={`${pageId}:${selector}:${cssProp}`} value={color} onColorChange={handleColorChange} />
      <span className="text-xs font-mono flex-1" style={{ color: L.textSecondary }}>{color}</span>
      <span className="text-xs tabular-nums" style={{ color: L.textQuaternary }}>
        {opacity}%
      </span>
    </div>
  );
}

function ToggleButton({
  active,
  icon,
  onClick,
  title,
}: {
  active: boolean;
  icon: React.ReactNode;
  onClick: () => void;
  title?: string;
}) {
  return (
    <button
      className="transition-colors"
      style={{
        padding: "3px 5px",
        borderRadius: L.radiusMicro,
        background: active ? L.accent : "transparent",
        color: active ? "#fff" : L.textTertiary,
      }}
      onMouseEnter={(e) => { if (!active) e.currentTarget.style.background = L.surfaceHover; }}
      onMouseLeave={(e) => { if (!active) e.currentTarget.style.background = "transparent"; }}
      onClick={onClick}
      title={title}
    >
      {icon}
    </button>
  );
}

function SectionHeader({
  title,
  icon,
  action,
}: {
  title: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between" style={{ padding: "6px 0" }}>
      <div className="flex items-center gap-1.5">
        {icon}
        <span
          className="text-[11px] uppercase tracking-wider select-none"
          style={{ fontWeight: 510, color: L.textTertiary }}
        >
          {title}
        </span>
      </div>
      {action}
    </div>
  );
}

function Divider() {
  return <div style={{ height: 1, background: L.borderSubtle, margin: "2px 0" }} />;
}

function FontSelector({
  currentFont,
  selector,
  pageId,
}: {
  currentFont: string;
  selector: string;
  pageId: string;
}) {
  const applyStyleChange = useProjectStore((s) => s.applyStyleChange);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const dropdownRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false);
        setSearch("");
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const filtered = search
    ? FONT_LIST.filter(f => f.name.toLowerCase().includes(search.toLowerCase()))
    : FONT_LIST;

  const selectFont = (fontValue: string) => {
    applyStyleChange(pageId, selector, "fontFamily", fontValue);
    emitStyleChange(pageId, selector, "fontFamily", fontValue);
    setOpen(false);
    setSearch("");
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        className="w-full flex items-center justify-between text-xs transition-colors"
        style={{
          background: L.inputBg,
          borderRadius: L.radiusButton,
          padding: "5px 8px",
          color: L.textPrimary,
          fontWeight: 510,
        }}
        onMouseEnter={(e) => { e.currentTarget.style.background = L.inputBgHover; }}
        onMouseLeave={(e) => { e.currentTarget.style.background = L.inputBg; }}
        onClick={() => setOpen(!open)}
      >
        <span className="truncate">{getFontName(currentFont)}</span>
        <ChevronDown
          className="h-3 w-3 shrink-0 transition-transform"
          style={{ color: L.textQuaternary, transform: open ? "rotate(180deg)" : undefined }}
        />
      </button>
      {open && (
        <div
          className="absolute z-[100] top-full left-0 right-0 mt-1 overflow-hidden"
          style={{
            background: L.elevatedBg,
            border: `1px solid ${L.borderDefault}`,
            borderRadius: L.radiusCard,
            boxShadow: "0 8px 24px rgba(0,0,0,0.4)",
          }}
        >
          <div style={{ padding: 6, borderBottom: `1px solid ${L.borderSubtle}` }}>
            <input
              ref={inputRef}
              type="text"
              placeholder="Search fonts..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.stopPropagation()}
              className="w-full text-xs outline-none"
              style={{
                background: L.inputBg,
                borderRadius: L.radiusButton,
                padding: "4px 8px",
                color: L.textPrimary,
              }}
            />
          </div>
          <div className="max-h-[200px] overflow-y-auto">
            {filtered.map((font) => (
              <button
                key={font.name}
                className="w-full text-left text-xs transition-colors"
                style={{
                  padding: "5px 10px",
                  fontFamily: font.value,
                  color: getFontName(currentFont) === font.name ? L.accent : L.textSecondary,
                  fontWeight: getFontName(currentFont) === font.name ? 510 : 400,
                }}
                onMouseEnter={(e) => { e.currentTarget.style.background = L.surfaceHover; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
                onClick={() => selectFont(font.value)}
              >
                {font.name}
              </button>
            ))}
            {filtered.length === 0 && (
              <p className="text-[10px] px-2.5 py-2" style={{ color: L.textQuaternary }}>No fonts found</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function WeightSelector({
  currentWeight,
  selector,
  pageId,
}: {
  currentWeight: string;
  selector: string;
  pageId: string;
}) {
  const applyStyleChange = useProjectStore((s) => s.applyStyleChange);
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  const currentLabel = FONT_WEIGHTS.find(w => w.value === currentWeight)?.label || currentWeight;

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        className="w-full flex items-center justify-between text-xs transition-colors"
        style={{
          background: L.inputBg,
          borderRadius: L.radiusButton,
          padding: "4px 8px",
          color: L.textSecondary,
        }}
        onMouseEnter={(e) => { e.currentTarget.style.background = L.inputBgHover; }}
        onMouseLeave={(e) => { e.currentTarget.style.background = L.inputBg; }}
        onClick={() => setOpen(!open)}
      >
        <span className="truncate">{currentLabel}</span>
        <ChevronDown
          className="h-3 w-3 shrink-0 transition-transform"
          style={{ color: L.textQuaternary, transform: open ? "rotate(180deg)" : undefined }}
        />
      </button>
      {open && (
        <div
          className="absolute z-[100] top-full left-0 right-0 mt-1 overflow-hidden max-h-[200px] overflow-y-auto"
          style={{
            background: L.elevatedBg,
            border: `1px solid ${L.borderDefault}`,
            borderRadius: L.radiusCard,
            boxShadow: "0 8px 24px rgba(0,0,0,0.4)",
          }}
        >
          {FONT_WEIGHTS.map((w) => (
            <button
              key={w.value}
              className="w-full text-left text-xs transition-colors"
              style={{
                padding: "5px 10px",
                fontWeight: Number(w.value),
                color: currentWeight === w.value ? L.accent : L.textSecondary,
              }}
              onMouseEnter={(e) => { e.currentTarget.style.background = L.surfaceHover; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
              onClick={() => {
                applyStyleChange(pageId, selector, "fontWeight", w.value);
                emitStyleChange(pageId, selector, "fontWeight", w.value);
                setOpen(false);
              }}
            >
              {w.label} ({w.value})
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Helpers for type checks ───

function isAutoLayout(d: string) { return d === "flex" || d === "inline-flex"; }
function isGrid(d: string) { return d === "grid" || d === "inline-grid"; }
function isTextElement(el: InspectedElement) {
  const tag = el.tagName.toLowerCase();
  return ["p","span","h1","h2","h3","h4","h5","h6","a","label","li","td","th","em","strong","b","i","u","small","code","pre"].includes(tag)
    || (el.textContent.length > 0 && el.textContent.length < 500);
}

// ─── Main Component ───

export function InspectorPanel() {
  const { inspectedElement, setInspectedElement, selectedPage, applyStyleChange, imageReplacements, addImageReplacement } = useProjectStore();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelected = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      if (!inspectedElement) return;
      const file = e.target.files?.[0];
      if (!file || !file.type.startsWith("image/")) return;
      if (file.size > 10 * 1024 * 1024) {
        alert("Image must be under 10MB");
        return;
      }

      const blobUrl = URL.createObjectURL(file);
      const reader = new FileReader();
      reader.onload = () => {
        const base64Data = reader.result as string;
        const safeName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
        const replacement: PendingImageReplacement = {
          pageId: inspectedElement.pageId,
          selector: inspectedElement.selector,
          originalSrc: inspectedElement.imageSrc || "",
          newFileName: safeName,
          newFilePath: `public/images/${safeName}`,
          base64Data,
          blobUrl,
          mimeType: file.type,
        };
        addImageReplacement(replacement);
        window.dispatchEvent(
          new CustomEvent("replace-image", {
            detail: { pageId: inspectedElement.pageId, selector: inspectedElement.selector, blobUrl },
          })
        );
      };
      reader.readAsDataURL(file);
      e.target.value = "";
    },
    [inspectedElement, addImageReplacement]
  );

  if (!selectedPage || !inspectedElement) return null;

  const el = inspectedElement;
  const s = el.styles;
  const sel = el.selector;
  const pid = el.pageId;
  const isAuto = isAutoLayout(s.display);
  const isGridLayout = isGrid(s.display);
  const isText = isTextElement(el);
  const bgColor = parseColor(s.backgroundColor);
  const textColor = parseColor(s.color);
  const borderColor = parseColor(s.borderColor);
  const showBorder = parseFloat(s.borderTopWidth) > 0 || parseFloat(s.borderRightWidth) > 0 || parseFloat(s.borderBottomWidth) > 0 || parseFloat(s.borderLeftWidth) > 0;
  const shadow = parseShadow(s.boxShadow);
  const hasFilter = s.filter && s.filter !== "none";
  const hasBackdropFilter = s.backdropFilter && s.backdropFilter !== "none";
  const hasTransform = s.transform && s.transform !== "none";
  const hasEffects = shadow || hasFilter || hasBackdropFilter || hasTransform;

  const typeLabel = (() => {
    const tag = el.tagName.toLowerCase();
    if (isAuto || isGridLayout) return "Frame";
    if (isText) return "Text";
    if (tag === "img" || tag === "svg") return "Image";
    if (tag === "input" || tag === "textarea" || tag === "select") return "Input";
    if (tag === "button" || tag === "a") return "Button";
    return "Frame";
  })();

  const padTop = parseNumeric(s.paddingTop);
  const padRight = parseNumeric(s.paddingRight);
  const padBottom = parseNumeric(s.paddingBottom);
  const padLeft = parseNumeric(s.paddingLeft);
  const radius = parseNumeric(s.borderRadius);

  const isImage = el.tagName.toLowerCase() === "img" && !!el.imageSrc;
  const existingReplacement = imageReplacements[pid]?.[sel];
  const currentImageSrc = existingReplacement?.blobUrl || el.imageSrc;

  const apply = (prop: string, val: string) => {
    applyStyleChange(pid, sel, prop, val);
    emitStyleChange(pid, sel, prop, val);
  };

  return (
    <div
      className="w-[260px] flex flex-col h-full shrink-0"
      style={{
        background: L.panelBg,
        borderLeft: `1px solid ${L.borderSubtle}`,
        color: L.textPrimary,
      }}
    >
      {/* Header */}
      <div
        className="flex items-center justify-between px-3"
        style={{
          height: 40,
          borderBottom: `1px solid ${L.borderSubtle}`,
        }}
      >
        <div className="flex items-center gap-2">
          <span className="text-[12px]" style={{ fontWeight: 590, color: L.textPrimary }}>{typeLabel}</span>
          <span className="text-[10px] font-mono" style={{ color: L.textQuaternary }}>{el.tagName}</span>
        </div>
        <button
          className="flex items-center justify-center transition-colors"
          style={{
            width: 24,
            height: 24,
            borderRadius: L.radiusButton,
            color: L.textTertiary,
          }}
          onMouseEnter={(e) => { e.currentTarget.style.background = L.surfaceHover; }}
          onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
          onClick={() => setInspectedElement(null)}
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <ScrollArea className="flex-1">
        <div className="px-3 py-1 space-y-0">
          {/* ─── Position ─── */}
          <SectionHeader title="Position" />
          <div className="grid grid-cols-2 gap-1.5 pb-2">
            <EditableNum label="X" value={parseNumeric(String(el.rect.x))} cssProp="left" unit="px" selector={sel} pageId={pid} />
            <EditableNum label="Y" value={parseNumeric(String(el.rect.y))} cssProp="top" unit="px" selector={sel} pageId={pid} />
            <EditableNum label="W" value={parseNumeric(String(el.rect.width))} cssProp="width" unit="px" selector={sel} pageId={pid} />
            <EditableNum label="H" value={parseNumeric(String(el.rect.height))} cssProp="height" unit="px" selector={sel} pageId={pid} />
          </div>

          <Divider />

          {/* ─── Image ─── */}
          {isImage && (
            <>
              <SectionHeader title="Image" icon={<ImageIcon className="h-3.5 w-3.5" style={{ color: L.accent }} />} />
              <div className="space-y-2 pb-2">
                <div
                  className="overflow-hidden"
                  style={{
                    borderRadius: L.radiusCard,
                    border: `1px solid ${L.borderDefault}`,
                    background: L.surfaceBg,
                  }}
                >
                  <img
                    src={currentImageSrc}
                    alt={el.imageAlt || ""}
                    className="w-full h-auto max-h-[120px] object-contain"
                  />
                </div>
                <div className="space-y-0.5">
                  <div className="text-[10px] font-mono truncate" style={{ color: L.textQuaternary }}>{el.imageSrc}</div>
                  {el.imageNaturalWidth && (
                    <div className="text-[10px]" style={{ color: L.textQuaternary }}>
                      {el.imageNaturalWidth} x {el.imageNaturalHeight}px
                    </div>
                  )}
                </div>
                <button
                  className="w-full flex items-center justify-center gap-1.5 text-xs transition-colors"
                  style={{
                    background: L.surfaceBg,
                    border: `1px solid ${L.borderDefault}`,
                    borderRadius: L.radiusButton,
                    padding: "6px 0",
                    color: L.textSecondary,
                    fontWeight: 510,
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.background = L.surfaceHover; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = L.surfaceBg; }}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="h-3 w-3" />
                  {existingReplacement ? "Replace Again" : "Replace Image"}
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleFileSelected}
                />
                {existingReplacement && (
                  <p className="text-[10px]" style={{ color: L.accent }}>
                    Changed — will upload on Publish
                  </p>
                )}
              </div>
              <Divider />
            </>
          )}

          {/* ─── Auto layout ─── */}
          {(isAuto || isGridLayout) && (
            <>
              <SectionHeader
                title="Layout"
                icon={isGridLayout
                  ? <Grid2X2 className="h-3.5 w-3.5" style={{ color: L.accent }} />
                  : <LayoutGrid className="h-3.5 w-3.5" style={{ color: L.accent }} />}
              />
              <div className="space-y-2 pb-2">
                {isAuto && (
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] w-10" style={{ color: L.textQuaternary }}>Flow</span>
                    <div
                      className="flex items-center gap-0.5"
                      style={{ background: L.inputBg, borderRadius: L.radiusButton, padding: 2 }}
                    >
                      <ToggleButton active={s.flexDirection === "row"} icon={<Columns3 className="h-3 w-3" />} onClick={() => apply("flexDirection", "row")} title="Row" />
                      <ToggleButton active={s.flexDirection === "column"} icon={<Rows3 className="h-3 w-3" />} onClick={() => apply("flexDirection", "column")} title="Column" />
                      <ToggleButton active={s.flexDirection === "row-reverse"} icon={<span className="text-[9px] px-0.5">r-r</span>} onClick={() => apply("flexDirection", "row-reverse")} title="Row Reverse" />
                      <ToggleButton active={s.flexDirection === "column-reverse"} icon={<span className="text-[9px] px-0.5">c-r</span>} onClick={() => apply("flexDirection", "column-reverse")} title="Column Reverse" />
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] w-10" style={{ color: L.textQuaternary }}>Wrap</span>
                  <div
                    className="flex items-center gap-0.5"
                    style={{ background: L.inputBg, borderRadius: L.radiusButton, padding: 2 }}
                  >
                    <ToggleButton active={s.flexWrap === "nowrap"} icon={<span className="text-[9px]">no</span>} onClick={() => apply("flexWrap", "nowrap")} />
                    <ToggleButton active={s.flexWrap === "wrap"} icon={<span className="text-[9px]">wr</span>} onClick={() => apply("flexWrap", "wrap")} />
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] w-10" style={{ color: L.textQuaternary }}>Align</span>
                  <div
                    className="flex items-center gap-0.5"
                    style={{ background: L.inputBg, borderRadius: L.radiusButton, padding: 2 }}
                  >
                    {([
                      { v: "flex-start", i: <AlignStartVertical className="h-3 w-3" /> },
                      { v: "center", i: <AlignCenterVertical className="h-3 w-3" /> },
                      { v: "flex-end", i: <AlignEndVertical className="h-3 w-3" /> },
                    ] as const).map(({ v, i }) => (
                      <ToggleButton key={v} active={s.alignItems === v} icon={i} onClick={() => apply("alignItems", v)} />
                    ))}
                  </div>
                  <div
                    className="flex items-center gap-0.5 ml-0.5"
                    style={{ background: L.inputBg, borderRadius: L.radiusButton, padding: 2 }}
                  >
                    {([
                      { v: "flex-start", i: <AlignLeft className="h-3 w-3" /> },
                      { v: "center", i: <AlignCenter className="h-3 w-3" /> },
                      { v: "flex-end", i: <AlignRight className="h-3 w-3" /> },
                      { v: "space-between", i: <span className="text-[8px]">sb</span> },
                    ] as const).map(({ v, i }) => (
                      <ToggleButton key={v} active={s.justifyContent === v} icon={i} onClick={() => apply("justifyContent", v)} />
                    ))}
                  </div>
                </div>
              </div>
              <Divider />
            </>
          )}

          {/* ─── Spacing ─── */}
          <SectionHeader title="Spacing" />
          <div className="space-y-2 pb-2">
            {(isAuto || isGridLayout) && (
              <EditableNum label="Gap" value={parseNumeric(s.gap)} cssProp="gap" unit="px" selector={sel} pageId={pid} />
            )}
            <div className="space-y-1">
              <span className="text-[10px]" style={{ color: L.textQuaternary }}>Padding</span>
              <div className="grid grid-cols-2 gap-1.5">
                <EditableNum label="T" value={padTop} cssProp="paddingTop" unit="px" selector={sel} pageId={pid} />
                <EditableNum label="R" value={padRight} cssProp="paddingRight" unit="px" selector={sel} pageId={pid} />
                <EditableNum label="B" value={padBottom} cssProp="paddingBottom" unit="px" selector={sel} pageId={pid} />
                <EditableNum label="L" value={padLeft} cssProp="paddingLeft" unit="px" selector={sel} pageId={pid} />
              </div>
            </div>
            <div className="space-y-1">
              <span className="text-[10px]" style={{ color: L.textQuaternary }}>Margin</span>
              <div className="grid grid-cols-2 gap-1.5">
                <EditableNum label="T" value={parseNumeric(s.marginTop)} cssProp="marginTop" unit="px" selector={sel} pageId={pid} />
                <EditableNum label="R" value={parseNumeric(s.marginRight)} cssProp="marginRight" unit="px" selector={sel} pageId={pid} />
                <EditableNum label="B" value={parseNumeric(s.marginBottom)} cssProp="marginBottom" unit="px" selector={sel} pageId={pid} />
                <EditableNum label="L" value={parseNumeric(s.marginLeft)} cssProp="marginLeft" unit="px" selector={sel} pageId={pid} />
              </div>
            </div>
          </div>

          <Divider />

          {/* ─── Appearance ─── */}
          <SectionHeader title="Appearance" icon={<Eye className="h-3 w-3" style={{ color: L.textQuaternary }} />} />
          <div className="space-y-1.5 pb-2">
            <div className="grid grid-cols-2 gap-1.5">
              <EditableNum label="Op" value={String(Math.round(parseFloat(s.opacity) * 100))} cssProp="opacity" selector={sel} pageId={pid} />
              <EditableNum label="R" value={radius} cssProp="borderRadius" unit="px" selector={sel} pageId={pid} />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] w-10" style={{ color: L.textQuaternary }}>Clip</span>
              <div
                className="flex items-center gap-0.5"
                style={{ background: L.inputBg, borderRadius: L.radiusButton, padding: 2 }}
              >
                <ToggleButton active={s.overflow === "hidden"} icon={<span className="text-[9px]">clip</span>} onClick={() => apply("overflow", "hidden")} />
                <ToggleButton active={s.overflow === "visible"} icon={<span className="text-[9px]">vis</span>} onClick={() => apply("overflow", "visible")} />
                <ToggleButton active={s.overflow === "auto" || s.overflow === "scroll"} icon={<span className="text-[9px]">scrl</span>} onClick={() => apply("overflow", "auto")} />
              </div>
            </div>
          </div>

          <Divider />

          {/* ─── Fill ─── */}
          <SectionHeader title="Fill" action={
            !bgColor ? (
              <button
                style={{ color: L.textQuaternary }}
                onMouseEnter={(e) => { e.currentTarget.style.color = L.textSecondary; }}
                onMouseLeave={(e) => { e.currentTarget.style.color = L.textQuaternary; }}
                onClick={() => apply("backgroundColor", "rgba(255,255,255,1)")}
              >
                <Plus className="h-3 w-3" />
              </button>
            ) : undefined
          } />
          <div className="pb-2">
            {bgColor ? (
              <EditableColor color={bgColor.hex} opacity={bgColor.opacity} cssProp="backgroundColor" selector={sel} pageId={pid} />
            ) : (
              <p className="text-[10px] py-1" style={{ color: L.textQuaternary }}>No fill</p>
            )}
          </div>

          <Divider />

          {/* ─── Stroke ─── */}
          <SectionHeader title="Stroke" action={
            !showBorder ? (
              <button
                style={{ color: L.textQuaternary }}
                onMouseEnter={(e) => { e.currentTarget.style.color = L.textSecondary; }}
                onMouseLeave={(e) => { e.currentTarget.style.color = L.textQuaternary; }}
                onClick={() => {
                  apply("borderWidth", "1px");
                  apply("borderStyle", "solid");
                  apply("borderColor", "rgba(255,255,255,0.2)");
                }}
              >
                <Plus className="h-3 w-3" />
              </button>
            ) : undefined
          } />
          <div className="pb-2">
            {showBorder && borderColor ? (
              <div className="space-y-1.5">
                <EditableColor color={borderColor.hex} opacity={borderColor.opacity} cssProp="borderColor" selector={sel} pageId={pid} />
                <div className="grid grid-cols-2 gap-1.5">
                  <EditableNum label="W" value={parseNumeric(s.borderTopWidth)} cssProp="borderWidth" unit="px" selector={sel} pageId={pid} />
                  <div
                    className="flex items-center gap-0.5"
                    style={{ background: L.inputBg, borderRadius: L.radiusButton, padding: 2 }}
                  >
                    {(["solid", "dashed", "dotted"] as const).map((st) => (
                      <ToggleButton key={st} active={s.borderStyle === st} icon={<span className="text-[8px]">{st.slice(0, 3)}</span>} onClick={() => apply("borderStyle", st)} />
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-[10px] py-1" style={{ color: L.textQuaternary }}>No stroke</p>
            )}
          </div>

          <Divider />

          {/* ─── Effects ─── */}
          <SectionHeader title="Effects" action={
            <button
              style={{ color: L.textQuaternary }}
              onMouseEnter={(e) => { e.currentTarget.style.color = L.textSecondary; }}
              onMouseLeave={(e) => { e.currentTarget.style.color = L.textQuaternary; }}
              onClick={() => {
                const newShadow = buildShadow({ x: 0, y: 4, blur: 12, spread: 0, color: "rgba(0,0,0,0.15)", inset: false });
                apply("boxShadow", newShadow);
              }}
            >
              <Plus className="h-3 w-3" />
            </button>
          } />
          <div className="pb-2 space-y-2">
            {shadow && (
              <div className="space-y-1.5">
                <span className="text-[10px]" style={{ color: L.textQuaternary }}>Shadow</span>
                {parseColor(shadow.color) && (
                  <div className="flex items-center gap-2">
                    <InspectorColorPicker
                      name={`${pid}:${sel}:shadow-color`}
                      value={parseColor(shadow.color)!.hex}
                      onColorChange={(_name, newHex) => {
                        const updated = { ...shadow, color: hexToRgba(newHex, parseColor(shadow.color)?.opacity || 100) };
                        apply("boxShadow", buildShadow(updated));
                      }}
                    />
                    <span className="text-[10px] font-mono flex-1" style={{ color: L.textSecondary }}>
                      {parseColor(shadow.color)!.hex}
                    </span>
                    <button
                      style={{ color: L.textQuaternary }}
                      onMouseEnter={(e) => { e.currentTarget.style.color = "#e5484d"; }}
                      onMouseLeave={(e) => { e.currentTarget.style.color = L.textQuaternary; }}
                      onClick={() => apply("boxShadow", "none")}
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                )}
                <div className="grid grid-cols-4 gap-1">
                  {([
                    { label: "X", val: shadow.x, field: "x" },
                    { label: "Y", val: shadow.y, field: "y" },
                    { label: "Bl", val: shadow.blur, field: "blur" },
                    { label: "Sp", val: shadow.spread, field: "spread" },
                  ] as const).map(({ label, val, field }) => (
                    <div key={field} className="flex flex-col items-center gap-0.5">
                      <span className="text-[9px]" style={{ color: L.textQuaternary }}>{label}</span>
                      <input
                        type="text"
                        defaultValue={String(val)}
                        className="w-full text-center text-[10px] font-mono tabular-nums outline-none"
                        style={{
                          background: L.inputBg,
                          borderRadius: L.radiusMicro,
                          padding: "2px 0",
                          color: L.textSecondary,
                        }}
                        onFocus={(e) => { e.currentTarget.style.background = L.inputBgFocus; e.currentTarget.select(); }}
                        onBlur={(e) => {
                          e.currentTarget.style.background = L.inputBg;
                          const v = parseFloat(e.currentTarget.value);
                          if (!isNaN(v)) {
                            const key = field === "blur" ? Math.max(0, v) : v;
                            apply("boxShadow", buildShadow({ ...shadow, [field]: key }));
                          }
                        }}
                        onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
                      />
                    </div>
                  ))}
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] w-10" style={{ color: L.textQuaternary }}>Type</span>
                  <div
                    className="flex items-center gap-0.5"
                    style={{ background: L.inputBg, borderRadius: L.radiusButton, padding: 2 }}
                  >
                    <ToggleButton
                      active={!shadow.inset}
                      icon={<span className="text-[9px]">outer</span>}
                      onClick={() => apply("boxShadow", buildShadow({ ...shadow, inset: false }))}
                    />
                    <ToggleButton
                      active={shadow.inset}
                      icon={<span className="text-[9px]">inset</span>}
                      onClick={() => apply("boxShadow", buildShadow({ ...shadow, inset: true }))}
                    />
                  </div>
                </div>
              </div>
            )}

            {hasFilter && (
              <div className="space-y-1">
                <span className="text-[10px]" style={{ color: L.textQuaternary }}>Filter</span>
                <div
                  className="text-[10px] font-mono break-all"
                  style={{ background: L.inputBg, borderRadius: L.radiusButton, padding: "4px 8px", color: L.textSecondary }}
                >
                  {s.filter}
                </div>
              </div>
            )}

            {hasBackdropFilter && (
              <div className="space-y-1">
                <span className="text-[10px]" style={{ color: L.textQuaternary }}>Backdrop</span>
                <div
                  className="text-[10px] font-mono break-all"
                  style={{ background: L.inputBg, borderRadius: L.radiusButton, padding: "4px 8px", color: L.textSecondary }}
                >
                  {s.backdropFilter}
                </div>
              </div>
            )}

            {hasTransform && (
              <div className="space-y-1">
                <span className="text-[10px]" style={{ color: L.textQuaternary }}>Transform</span>
                <div
                  className="text-[10px] font-mono break-all"
                  style={{ background: L.inputBg, borderRadius: L.radiusButton, padding: "4px 8px", color: L.textSecondary }}
                >
                  {s.transform}
                </div>
              </div>
            )}

            {!hasEffects && (
              <p className="text-[10px] py-1" style={{ color: L.textQuaternary }}>No effects</p>
            )}
          </div>

          {/* ─── Typography ─── */}
          {isText && (
            <>
              <Divider />
              <SectionHeader title="Typography" />
              <div className="space-y-2 pb-2">
                <FontSelector currentFont={s.fontFamily} selector={sel} pageId={pid} />
                <WeightSelector currentWeight={s.fontWeight} selector={sel} pageId={pid} />

                <div className="grid grid-cols-3 gap-1.5">
                  <EditableNum label="Sz" value={parseNumeric(s.fontSize)} cssProp="fontSize" unit="px" selector={sel} pageId={pid} />
                  <EditableNum label="Lh" value={parseNumeric(s.lineHeight)} cssProp="lineHeight" unit="px" selector={sel} pageId={pid} />
                  <EditableNum label="Ls" value={parseNumeric(s.letterSpacing)} cssProp="letterSpacing" unit="px" selector={sel} pageId={pid} />
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] w-10" style={{ color: L.textQuaternary }}>Style</span>
                  <div
                    className="flex items-center gap-0.5"
                    style={{ background: L.inputBg, borderRadius: L.radiusButton, padding: 2 }}
                  >
                    <ToggleButton
                      active={parseInt(s.fontWeight) >= 700}
                      icon={<Bold className="h-3 w-3" />}
                      onClick={() => apply("fontWeight", parseInt(s.fontWeight) >= 700 ? "400" : "700")}
                      title="Bold"
                    />
                    <ToggleButton
                      active={false}
                      icon={<Italic className="h-3 w-3" />}
                      onClick={() => apply("fontStyle", "italic")}
                      title="Italic"
                    />
                    <ToggleButton
                      active={s.textDecoration.includes("underline")}
                      icon={<Underline className="h-3 w-3" />}
                      onClick={() => apply("textDecoration", s.textDecoration.includes("underline") ? "none" : "underline")}
                      title="Underline"
                    />
                    <ToggleButton
                      active={s.textDecoration.includes("line-through")}
                      icon={<Strikethrough className="h-3 w-3" />}
                      onClick={() => apply("textDecoration", s.textDecoration.includes("line-through") ? "none" : "line-through")}
                      title="Strikethrough"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] w-10" style={{ color: L.textQuaternary }}>Align</span>
                  <div
                    className="flex items-center gap-0.5"
                    style={{ background: L.inputBg, borderRadius: L.radiusButton, padding: 2 }}
                  >
                    {([
                      { v: "left", i: <AlignLeft className="h-3 w-3" /> },
                      { v: "center", i: <AlignCenter className="h-3 w-3" /> },
                      { v: "right", i: <AlignRight className="h-3 w-3" /> },
                    ] as const).map(({ v, i }) => (
                      <ToggleButton key={v} active={s.textAlign === v} icon={i} onClick={() => apply("textAlign", v)} />
                    ))}
                  </div>
                </div>

                {textColor && (
                  <div className="space-y-1">
                    <span className="text-[10px]" style={{ color: L.textQuaternary }}>Color</span>
                    <EditableColor color={textColor.hex} opacity={textColor.opacity} cssProp="color" selector={sel} pageId={pid} />
                  </div>
                )}
              </div>
            </>
          )}

          {/* ─── Code info ─── */}
          <Divider />
          <SectionHeader title="Code" />
          <div className="pb-3 space-y-1.5">
            <div className="text-[10px]" style={{ color: L.textQuaternary }}>Selector</div>
            <code
              className="text-[10px] font-mono block break-all"
              style={{
                background: L.inputBg,
                borderRadius: L.radiusButton,
                padding: "4px 8px",
                color: L.textTertiary,
              }}
            >
              {el.selector}
            </code>
            {el.className && (
              <>
                <div className="text-[10px] mt-1" style={{ color: L.textQuaternary }}>Classes</div>
                <div className="flex flex-wrap gap-1">
                  {el.className.split(" ").filter(Boolean).map((cls, i) => (
                    <span
                      key={i}
                      className="text-[10px] font-mono"
                      style={{
                        background: L.inputBg,
                        borderRadius: L.radiusMicro,
                        padding: "1px 6px",
                        color: L.textTertiary,
                      }}
                    >
                      .{cls}
                    </span>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </ScrollArea>
    </div>
  );
}
