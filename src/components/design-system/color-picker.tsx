"use client";

import { useState, useRef, useCallback, useEffect, useMemo } from "react";
import { useProjectStore } from "@/store/project-store";

// ─── Color math ───

function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r = 0, g = 0, b = 0;
  if (h < 60) { r = c; g = x; }
  else if (h < 120) { r = x; g = c; }
  else if (h < 180) { g = c; b = x; }
  else if (h < 240) { g = x; b = c; }
  else if (h < 300) { r = x; b = c; }
  else { r = c; b = x; }
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}

function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d + 6) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  const s = max === 0 ? 0 : d / max;
  return [h, s, max];
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, Math.round(l * 100)];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = ((g - b) / d + 6) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [Math.round(h * 60), Math.round(s * 100), Math.round(l * 100)];
}

function hexToRgb(hex: string): [number, number, number] {
  hex = hex.replace(/^#/, "");
  if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
  const n = parseInt(hex, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  return "#" + [r, g, b].map((x) => x.toString(16).padStart(2, "0")).join("");
}

function parseColorToHsv(value: string): [number, number, number] {
  if (value.startsWith("#")) {
    const [r, g, b] = hexToRgb(value);
    return rgbToHsv(r, g, b);
  }
  const rgbMatch = value.match(/rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)/);
  if (rgbMatch) return rgbToHsv(parseInt(rgbMatch[1]), parseInt(rgbMatch[2]), parseInt(rgbMatch[3]));
  const hslMatch = value.match(/hsl\(\s*([\d.]+)\s*,?\s*([\d.]+)%?\s*,?\s*([\d.]+)%?\s*\)/i);
  if (hslMatch) {
    const h = parseFloat(hslMatch[1]), s = parseFloat(hslMatch[2]) / 100, l = parseFloat(hslMatch[3]) / 100;
    const a2 = s * Math.min(l, 1 - l);
    const f = (n: number) => { const k = (n + h / 30) % 12; return l - a2 * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
    return rgbToHsv(Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255));
  }
  const rawHsl = value.match(/([\d.]+)\s+([\d.]+)%?\s+([\d.]+)%?/);
  if (rawHsl) {
    const h = parseFloat(rawHsl[1]), s = parseFloat(rawHsl[2]) / 100, l = parseFloat(rawHsl[3]) / 100;
    const a2 = s * Math.min(l, 1 - l);
    const f = (n: number) => { const k = (n + h / 30) % 12; return l - a2 * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
    return rgbToHsv(Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255));
  }
  return [0, 0, 0.5];
}

/*
 * ─── Linear Design System Tokens ───
 * bg: #0f1011 (panel), #191a1b (elevated), #28282c (secondary surface)
 * text: #f7f8f8 (primary), #d0d6e0 (secondary), #8a8f98 (tertiary), #62666d (quaternary)
 * accent: #5e6ad2 (brand), #7170ff (interactive), #828fff (hover)
 * border: rgba(255,255,255,0.05) subtle, rgba(255,255,255,0.08) standard
 * radius: 6px buttons/inputs, 8px cards, 12px panels
 * weights: 400 read, 510 emphasis, 590 strong
 */

const CHECKER =
  "url('data:image/svg+xml,<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"8\" height=\"8\"><rect width=\"4\" height=\"4\" fill=\"%23444\"/><rect x=\"4\" y=\"4\" width=\"4\" height=\"4\" fill=\"%23444\"/><rect x=\"4\" width=\"4\" height=\"4\" fill=\"%23333\"/><rect y=\"4\" width=\"4\" height=\"4\" fill=\"%23333\"/></svg>')";

// ─── Drag helper ───

function useDrag(onUpdate: (e: MouseEvent | React.MouseEvent) => void) {
  const dragging = useRef(false);
  const cb = useRef(onUpdate);
  cb.current = onUpdate;
  const handleDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    dragging.current = true;
    cb.current(e);
    const move = (ev: MouseEvent) => { if (dragging.current) cb.current(ev); };
    const up = () => { dragging.current = false; window.removeEventListener("mousemove", move); window.removeEventListener("mouseup", up); };
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
  }, []);
  return handleDown;
}

// ─── Types ───

type ColorMode = "hex" | "rgb" | "hsl";
type FillType = "solid" | "linear" | "radial";

interface GradientStop { id: string; color: string; position: number; }

interface ColorPickerProps {
  name: string;
  value: string;
  onColorChange: (name: string, value: string) => void;
}

function stopsToCSS(stops: GradientStop[], type: FillType, angle: number): string {
  const sorted = [...stops].sort((a, b) => a.position - b.position);
  const s = sorted.map((s) => `${s.color} ${s.position}%`).join(", ");
  return type === "radial" ? `radial-gradient(circle, ${s})` : `linear-gradient(${angle}deg, ${s})`;
}

// ─── Main ColorPicker ───

export function ColorPicker({ name, value, onColorChange }: ColorPickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [fillType, setFillType] = useState<FillType>("solid");
  const [hsv, setHsv] = useState<[number, number, number]>(() => parseColorToHsv(value));
  const [opacity, setOpacity] = useState(100);
  const [mode, setMode] = useState<ColorMode>("hex");
  const [hexInput, setHexInput] = useState(() => {
    const [r, g, b] = hsvToRgb(...parseColorToHsv(value));
    return rgbToHex(r, g, b).replace("#", "").toUpperCase();
  });
  const [gradStops, setGradStops] = useState<GradientStop[]>([
    { id: "s1", color: "#000000", position: 0 },
    { id: "s2", color: "#ffffff", position: 100 },
  ]);
  const [gradAngle, setGradAngle] = useState(90);
  const [activeStopId, setActiveStopId] = useState("s1");
  const containerRef = useRef<HTMLDivElement>(null);
  const project = useProjectStore((s) => s.project);

  const [r, g, b] = hsvToRgb(hsv[0], hsv[1], hsv[2]);
  const currentHex = rgbToHex(r, g, b);
  const [hslH, hslS, hslL] = rgbToHsl(r, g, b);

  const docColors = useMemo(() => {
    const colors = project?.designSystem?.colors?.map((c) => {
      const p = parseColorToHsv(c.value);
      const [cr, cg, cb] = hsvToRgb(...p);
      return rgbToHex(cr, cg, cb);
    }) || [];
    return Array.from(new Set(colors));
  }, [project?.designSystem?.colors]);

  useEffect(() => {
    if (fillType !== "solid") {
      const stop = gradStops.find((s) => s.id === activeStopId);
      if (stop) {
        const p = parseColorToHsv(stop.color);
        setHsv(p);
        const [sr, sg, sb] = hsvToRgb(...p);
        setHexInput(rgbToHex(sr, sg, sb).replace("#", "").toUpperCase());
      }
    }
  }, [activeStopId, fillType]);

  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setIsOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [isOpen]);

  const emitChange = useCallback((h: number, s: number, v: number) => {
    const [r2, g2, b2] = hsvToRgb(h, s, v);
    const hex = rgbToHex(r2, g2, b2);
    setHexInput(hex.replace("#", "").toUpperCase());
    if (fillType === "solid") {
      onColorChange(name, hex);
    } else {
      setGradStops((prev) => {
        const next = prev.map((st) => st.id === activeStopId ? { ...st, color: hex } : st);
        onColorChange(name, stopsToCSS(next, fillType, gradAngle));
        return next;
      });
    }
  }, [name, onColorChange, fillType, activeStopId, gradAngle]);

  const emitGrad = useCallback((stops: GradientStop[], angle: number, type: FillType) => {
    onColorChange(name, stopsToCSS(stops, type, angle));
  }, [name, onColorChange]);

  const cycleMode = () => setMode((m) => (m === "hex" ? "rgb" : m === "rgb" ? "hsl" : "hex"));

  const swatchBg = fillType === "solid" ? currentHex : stopsToCSS(gradStops, fillType, gradAngle);

  /* Linear token: input field */
  const inputCls =
    "w-full text-[11px] font-[510] font-mono tabular-nums bg-[rgba(255,255,255,0.02)] border border-[rgba(255,255,255,0.08)] rounded-[6px] h-[28px] px-1.5 outline-none text-center text-[#d0d6e0] placeholder:text-[#62666d] focus:border-[#5e6ad2] focus:bg-[rgba(255,255,255,0.04)] transition-all [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none";

  return (
    <div className="relative" ref={containerRef}>
      {/* Linear swatch trigger: 6px radius, rgba border */}
      <button
        className="h-7 w-7 rounded-[6px] border border-[rgba(255,255,255,0.08)] shrink-0 cursor-pointer hover:border-[rgba(255,255,255,0.15)] transition-all"
        style={{ background: swatchBg }}
        onClick={() => setIsOpen(!isOpen)}
      />

      {isOpen && (
        <div
          className="absolute top-9 left-0 z-[9999] w-[240px] overflow-hidden"
          style={{
            /* Linear: #191a1b elevated surface, 12px panel radius */
            backgroundColor: "#191a1b",
            borderRadius: 12,
            border: "1px solid rgba(255,255,255,0.08)",
            /* Linear Dialog shadow: ring + elevated */
            boxShadow: "rgba(0,0,0,0.2) 0px 0px 0px 1px, rgba(0,0,0,0.4) 0px 4px 16px, rgba(0,0,0,0.2) 0px 8px 32px",
          }}
        >

          {/* ── Fill type icons — Linear style icon buttons ── */}
          <div className="flex items-center gap-[2px] px-3 pt-3 pb-1.5">
            {([
              { type: "solid" as FillType, label: "Solid", path: <rect x="3" y="3" width="10" height="10" rx="2" fill="currentColor"/> },
              { type: "linear" as FillType, label: "Linear gradient", path: (
                <>
                  <defs><linearGradient id="cpLg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" stopOpacity="0.1"/><stop offset="100%" stopColor="currentColor"/></linearGradient></defs>
                  <rect x="3" y="3" width="10" height="10" rx="2" fill="url(#cpLg)"/>
                </>
              )},
              { type: "radial" as FillType, label: "Radial gradient", path: (
                <>
                  <defs><radialGradient id="cpRg"><stop offset="0%" stopColor="currentColor"/><stop offset="100%" stopColor="currentColor" stopOpacity="0.1"/></radialGradient></defs>
                  <rect x="3" y="3" width="10" height="10" rx="2" fill="url(#cpRg)"/>
                </>
              )},
            ]).map(({ type, label, path }) => (
              <button
                key={type}
                className={`w-7 h-7 rounded-[6px] flex items-center justify-center transition-all ${
                  fillType === type
                    ? "bg-[rgba(255,255,255,0.05)] text-[#7170ff]"
                    : "text-[#62666d] hover:text-[#8a8f98] hover:bg-[rgba(255,255,255,0.02)]"
                }`}
                onClick={() => {
                  setFillType(type);
                  if (type === "solid") onColorChange(name, currentHex);
                  else emitGrad(gradStops, gradAngle, type);
                }}
                title={label}
              >
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none">{path}</svg>
              </button>
            ))}
          </div>

          {/* ── Gradient bar ── */}
          {fillType !== "solid" && (
            <div className="px-3 pb-2">
              <GradientBar
                stops={gradStops} activeStopId={activeStopId} fillType={fillType} angle={gradAngle}
                onStopSelect={setActiveStopId}
                onStopsChange={(stops) => { setGradStops(stops); emitGrad(stops, gradAngle, fillType); }}
                onAddStop={(pos) => {
                  const sorted = [...gradStops].sort((a, b) => a.position - b.position);
                  let color = "#888888";
                  for (let i = 0; i < sorted.length - 1; i++) {
                    if (pos >= sorted[i].position && pos <= sorted[i + 1].position) {
                      const t = (pos - sorted[i].position) / (sorted[i + 1].position - sorted[i].position);
                      const [r1, g1, b1] = hexToRgb(sorted[i].color);
                      const [r2, g2, b2] = hexToRgb(sorted[i + 1].color);
                      color = rgbToHex(Math.round(r1 + (r2 - r1) * t), Math.round(g1 + (g2 - g1) * t), Math.round(b1 + (b2 - b1) * t));
                      break;
                    }
                  }
                  const id = `s${Date.now()}`;
                  const next = [...gradStops, { id, color, position: pos }];
                  setGradStops(next);
                  setActiveStopId(id);
                  emitGrad(next, gradAngle, fillType);
                }}
              />
              {fillType === "linear" && (
                <div className="flex items-center gap-2 mt-1.5">
                  <AngleWheel angle={gradAngle} onChange={(a) => { setGradAngle(a); emitGrad(gradStops, a, fillType); }} />
                  <input type="number" value={gradAngle}
                    onChange={(e) => { const a = Math.max(0, Math.min(360, parseInt(e.target.value) || 0)); setGradAngle(a); emitGrad(gradStops, a, fillType); }}
                    className={inputCls + " !w-14"} />
                  <span className="text-[10px] text-[#62666d] font-[510]">deg</span>
                </div>
              )}
            </div>
          )}

          {/* ── Sat/Bright field ── */}
          <SatBrightField hue={hsv[0]} sat={hsv[1]} bright={hsv[2]}
            onChange={(s, v) => { const next: [number, number, number] = [hsv[0], s, v]; setHsv(next); emitChange(...next); }} />

          {/* ── Controls ── */}
          <div className="px-3 pb-3 pt-2.5 space-y-2.5">
            {/* Eyedropper + sliders */}
            <div className="flex items-center gap-2">
              <button
                className="w-7 h-7 rounded-[6px] flex items-center justify-center hover:bg-[rgba(255,255,255,0.05)] transition-colors text-[#8a8f98] hover:text-[#f7f8f8] shrink-0"
                title="Pick color from screen"
                onClick={async () => {
                  try {
                    // @ts-expect-error EyeDropper API
                    const dropper = new EyeDropper();
                    const result = await dropper.open();
                    const [cr, cg, cb] = hexToRgb(result.sRGBHex);
                    const newHsv = rgbToHsv(cr, cg, cb);
                    setHsv(newHsv); emitChange(...newHsv);
                  } catch { /* cancelled */ }
                }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m2 22 1-1h3l9-9"/><path d="M3 21v-3l9-9"/>
                  <path d="m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3L15 6"/>
                </svg>
              </button>
              <div className="flex flex-col gap-[6px] flex-1">
                <HueSlider hue={hsv[0]} onChange={(h) => { const next: [number, number, number] = [h, hsv[1], hsv[2]]; setHsv(next); emitChange(...next); }} />
                <OpacitySlider color={currentHex} opacity={opacity} onChange={setOpacity} />
              </div>
            </div>

            {/* ── Mode selector + inputs — Linear: Hex dropdown style ── */}
            <div className="flex items-center gap-1">
              <button
                className="h-[28px] px-2 rounded-[6px] bg-[rgba(255,255,255,0.02)] border border-[rgba(255,255,255,0.08)] text-[11px] font-[510] text-[#8a8f98] hover:text-[#d0d6e0] hover:bg-[rgba(255,255,255,0.04)] transition-all flex items-center gap-1 shrink-0"
                onClick={cycleMode}
              >
                {mode === "hex" ? "Hex" : mode === "rgb" ? "RGB" : "HSL"}
                <svg width="8" height="8" viewBox="0 0 8 8" fill="none"><path d="M2 3l2 2 2-2" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/></svg>
              </button>

              {mode === "hex" && (
                <input type="text" value={hexInput}
                  onChange={(e) => {
                    const v = e.target.value.replace(/[^0-9a-fA-F]/g, "").slice(0, 6);
                    setHexInput(v);
                    if (v.length === 6) {
                      const [cr, cg, cb] = hexToRgb(v);
                      const newHsv = rgbToHsv(cr, cg, cb);
                      setHsv(newHsv);
                      if (fillType === "solid") onColorChange(name, "#" + v);
                      else {
                        const hex = "#" + v;
                        setGradStops((prev) => { const next = prev.map((st) => st.id === activeStopId ? { ...st, color: hex } : st); emitGrad(next, gradAngle, fillType); return next; });
                      }
                    }
                  }}
                  onBlur={() => setHexInput(currentHex.replace("#", "").toUpperCase())}
                  className={inputCls + " flex-1"} />
              )}

              {mode === "rgb" && ([
                { val: r, idx: 0 },
                { val: g, idx: 1 },
                { val: b, idx: 2 },
              ]).map(({ val, idx }) => (
                <input key={idx} type="number" min={0} max={255} value={val}
                  onChange={(e) => {
                    const n = Math.max(0, Math.min(255, parseInt(e.target.value) || 0));
                    const rgb: [number, number, number] = [r, g, b]; rgb[idx] = n;
                    const newHsv = rgbToHsv(...rgb); setHsv(newHsv); emitChange(...newHsv);
                  }}
                  className={inputCls + " flex-1"} />
              ))}

              {mode === "hsl" && ([
                { val: hslH, max: 360 },
                { val: hslS, max: 100 },
                { val: hslL, max: 100 },
              ]).map(({ val, max }, idx) => (
                <input key={idx} type="number" min={0} max={max} value={val}
                  onChange={(e) => {
                    const n = Math.max(0, Math.min(max, parseInt(e.target.value) || 0));
                    const arr = [hslH, hslS, hslL]; arr[idx] = n;
                    const hh = arr[0], ss = arr[1] / 100, ll = arr[2] / 100;
                    const a2 = ss * Math.min(ll, 1 - ll);
                    const f = (nn: number) => { const k = (nn + hh / 30) % 12; return ll - a2 * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
                    const newHsv = rgbToHsv(Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255));
                    setHsv(newHsv); emitChange(...newHsv);
                  }}
                  className={inputCls + " flex-1"} />
              ))}

              {/* Opacity */}
              <div className="flex items-center gap-0.5 shrink-0">
                <input type="number" min={0} max={100} value={opacity}
                  onChange={(e) => setOpacity(Math.max(0, Math.min(100, parseInt(e.target.value) || 0)))}
                  className={inputCls + " !w-10"} />
                <span className="text-[10px] text-[#62666d] font-[510]">%</span>
              </div>
            </div>

            {/* ── On this page — document colors ── */}
            {docColors.length > 0 && (
              <div className="pt-2 border-t border-[rgba(255,255,255,0.05)]">
                <span className="text-[11px] text-[#62666d] font-[510] block mb-2">On this page</span>
                <div className="flex flex-wrap gap-1">
                  {docColors.slice(0, 32).map((hex) => (
                    <button
                      key={hex}
                      className={`w-[18px] h-[18px] rounded-[4px] border transition-all ${
                        hex.toLowerCase() === currentHex.toLowerCase()
                          ? "border-[#7170ff] ring-1 ring-[rgba(113,112,255,0.3)] scale-110"
                          : "border-[rgba(255,255,255,0.05)] hover:border-[rgba(255,255,255,0.15)]"
                      }`}
                      style={{ backgroundColor: hex }}
                      onClick={() => {
                        const [cr, cg, cb] = hexToRgb(hex);
                        const newHsv = rgbToHsv(cr, cg, cb);
                        setHsv(newHsv); emitChange(...newHsv);
                      }}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Sat/Bright 2D ───

function SatBrightField({ hue, sat, bright, onChange }: { hue: number; sat: number; bright: number; onChange: (s: number, v: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const update = useCallback((e: MouseEvent | React.MouseEvent) => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    onChange(Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)), 1 - Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)));
  }, [onChange]);
  const onDown = useDrag(update);
  const [hr, hg, hb] = hsvToRgb(hue, 1, 1);

  return (
    <div ref={ref} className="w-full h-[152px] relative cursor-crosshair select-none" style={{ backgroundColor: `rgb(${hr},${hg},${hb})` }} onMouseDown={onDown}>
      <div className="absolute inset-0" style={{ background: "linear-gradient(to right, #fff, transparent)" }} />
      <div className="absolute inset-0" style={{ background: "linear-gradient(to bottom, transparent, #000)" }} />
      {/* Linear: white border handle, ring shadow */}
      <div className="absolute w-[14px] h-[14px] rounded-full pointer-events-none" style={{
        left: `${sat * 100}%`, top: `${(1 - bright) * 100}%`, transform: "translate(-50%, -50%)",
        border: "2px solid #f7f8f8",
        boxShadow: "rgba(0,0,0,0.2) 0px 0px 0px 1px, rgba(0,0,0,0.4) 0px 2px 4px",
      }} />
    </div>
  );
}

// ─── Hue slider ───

function HueSlider({ hue, onChange }: { hue: number; onChange: (h: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const update = useCallback((e: MouseEvent | React.MouseEvent) => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    onChange(Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)) * 360);
  }, [onChange]);
  const onDown = useDrag(update);
  return (
    <div ref={ref} className="w-full h-[10px] rounded-full relative cursor-pointer select-none"
      style={{ background: "linear-gradient(to right, #f00 0%, #ff0 17%, #0f0 33%, #0ff 50%, #00f 67%, #f0f 83%, #f00 100%)" }}
      onMouseDown={onDown}>
      <div className="absolute top-1/2 w-[14px] h-[14px] rounded-full pointer-events-none" style={{
        left: `${(hue / 360) * 100}%`, transform: "translate(-50%, -50%)",
        border: "2px solid #f7f8f8", backgroundColor: `hsl(${hue}, 100%, 50%)`,
        boxShadow: "rgba(0,0,0,0.2) 0px 0px 0px 1px, rgba(0,0,0,0.3) 0px 1px 3px",
      }} />
    </div>
  );
}

// ─── Opacity slider ───

function OpacitySlider({ color, opacity, onChange }: { color: string; opacity: number; onChange: (o: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const update = useCallback((e: MouseEvent | React.MouseEvent) => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    onChange(Math.round(Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)) * 100));
  }, [onChange]);
  const onDown = useDrag(update);
  return (
    <div ref={ref} className="w-full h-[10px] rounded-full relative cursor-pointer select-none overflow-hidden"
      style={{ backgroundImage: CHECKER, backgroundSize: "8px 8px" }} onMouseDown={onDown}>
      <div className="absolute inset-0 rounded-full" style={{ background: `linear-gradient(to right, transparent, ${color})` }} />
      <div className="absolute top-1/2 w-[14px] h-[14px] rounded-full pointer-events-none" style={{
        left: `${opacity}%`, transform: "translate(-50%, -50%)",
        border: "2px solid #f7f8f8",
        boxShadow: "rgba(0,0,0,0.2) 0px 0px 0px 1px, rgba(0,0,0,0.3) 0px 1px 3px",
      }} />
    </div>
  );
}

// ─── Gradient bar ───

function GradientBar({ stops, activeStopId, onStopSelect, onStopsChange, onAddStop }: {
  stops: GradientStop[]; activeStopId: string; fillType: FillType; angle: number;
  onStopSelect: (id: string) => void; onStopsChange: (stops: GradientStop[]) => void; onAddStop: (position: number) => void;
}) {
  const barRef = useRef<HTMLDivElement>(null);
  const sorted = [...stops].sort((a, b) => a.position - b.position);
  const grad = sorted.map((s) => `${s.color} ${s.position}%`).join(", ");
  return (
    <div className="space-y-1">
      <div ref={barRef} className="w-full h-[14px] rounded-[4px] relative cursor-pointer"
        style={{ backgroundImage: CHECKER, backgroundSize: "8px 8px", border: "1px solid rgba(255,255,255,0.05)" }}
        onClick={(e) => {
          const rect = barRef.current?.getBoundingClientRect();
          if (!rect) return;
          const pos = Math.round(((e.clientX - rect.left) / rect.width) * 100);
          const near = stops.find((s) => Math.abs(s.position - pos) < 5);
          near ? onStopSelect(near.id) : onAddStop(pos);
        }}>
        <div className="absolute inset-0 rounded-[4px]" style={{ background: `linear-gradient(to right, ${grad})` }} />
      </div>
      <div className="relative h-[16px]">
        {stops.map((stop) => (
          <StopHandle key={stop.id} stop={stop} isActive={stop.id === activeStopId}
            onSelect={() => onStopSelect(stop.id)}
            onPosChange={(pos) => onStopsChange(stops.map((s) => s.id === stop.id ? { ...s, position: pos } : s))}
            onDelete={() => { if (stops.length <= 2) return; const rest = stops.filter((s) => s.id !== stop.id); onStopsChange(rest); if (activeStopId === stop.id) onStopSelect(rest[0].id); }}
            barRef={barRef} />
        ))}
      </div>
    </div>
  );
}

function StopHandle({ stop, isActive, onSelect, onPosChange, onDelete, barRef }: {
  stop: GradientStop; isActive: boolean; onSelect: () => void; onPosChange: (pos: number) => void; onDelete: () => void;
  barRef: React.RefObject<HTMLDivElement | null>;
}) {
  const onDown = useDrag((e) => {
    const rect = barRef.current?.getBoundingClientRect();
    if (!rect) return;
    onPosChange(Math.max(0, Math.min(100, Math.round(((e.clientX - rect.left) / rect.width) * 100))));
  });
  return (
    <div className="absolute top-0 cursor-ew-resize" style={{ left: `${stop.position}%`, transform: "translateX(-50%)" }}
      onMouseDown={(e) => { onSelect(); onDown(e); }} onDoubleClick={onDelete}>
      <div className={`w-[12px] h-[14px] rounded-[2px] border-[1.5px] transition-all ${
        isActive ? "border-[#7170ff] shadow-[0_0_0_1px_rgba(113,112,255,0.3)]" : "border-[rgba(255,255,255,0.4)] hover:border-[#f7f8f8]"
      }`} style={{ backgroundColor: stop.color }} />
    </div>
  );
}

// ─── Angle wheel ───

function AngleWheel({ angle, onChange }: { angle: number; onChange: (a: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const onDown = useDrag((e) => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
    const deg = Math.round(((Math.atan2(e.clientY - cy, e.clientX - cx) * 180) / Math.PI + 90 + 360) % 360);
    onChange(deg);
  });
  const rad = ((angle - 90) * Math.PI) / 180;
  return (
    <div ref={ref} className="w-5 h-5 rounded-full border border-[rgba(255,255,255,0.08)] bg-[rgba(255,255,255,0.02)] relative cursor-pointer shrink-0" onMouseDown={onDown}>
      <div className="absolute w-[5px] h-[5px] rounded-full bg-[#7170ff]"
        style={{ left: 10 + Math.cos(rad) * 7, top: 10 + Math.sin(rad) * 7, transform: "translate(-50%, -50%)" }} />
    </div>
  );
}
