"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { 
  Bold, 
  Italic, 
  Underline, 
  Strikethrough, 
  List, 
  ListOrdered, 
  AlignLeft, 
  AlignCenter, 
  AlignRight, 
  RemoveFormatting, 
  Link as LinkIcon, 
  Quote, 
  Palette, 
  Highlighter, 
  Type, 
  Heading1, 
  Heading2, 
  Heading3, 
  RotateCcw 
} from "lucide-react";

/**
 * Universal HTML Sanitizer for public blog pages
 * Strips active scripts, iframes, and inline event handlers, while preserving all rich formatting.
 */
export function sanitizeBlogContent(raw: string): string {
  if (!raw) return "";

  // 1. If plain text without any HTML tags, preserve paragraphs and line breaks cleanly
  const hasHtml = /<[a-z][\s\S]*>/i.test(raw);
  if (!hasHtml) {
    const cleanPlain = raw
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
    return cleanPlain
      .split(/\n\n+/)
      .map((para) => `<p>${para.replace(/\n/g, "<br/>")}</p>`)
      .join("");
  }

  // 2. Sanitize HTML
  let sanitized = raw;

  // Remove <script> and <iframe> elements entirely
  sanitized = sanitized.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "");
  sanitized = sanitized.replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, "");
  sanitized = sanitized.replace(/<object\b[^<]*(?:(?!<\/object>)<[^<]*)*<\/object>/gi, "");
  sanitized = sanitized.replace(/<embed\b[^>]*>/gi, "");

  // Strip on* inline event handlers (e.g. onclick, onerror, onload)
  sanitized = sanitized.replace(/\s+on[a-zA-Z]+\s*=\s*(['"]).*?\1/gi, "");
  sanitized = sanitized.replace(/\s+on[a-zA-Z]+\s*=\s*[^ >]+/gi, "");

  // Strip javascript: URLs
  sanitized = sanitized.replace(/(href|src)\s*=\s*['"]\s*javascript:[^'"]*['"]/gi, '$1="#"');

  return sanitized;
}

interface BlogRichTextEditorProps {
  value: string;
  onChange: (content: string) => void;
  placeholder?: string;
  minHeight?: string;
}

const LUXURY_PALETTE = [
  { name: "Default", color: "inherit" },
  { name: "Navy", color: "#0f172a" },
  { name: "Gold", color: "#c5a85c" },
  { name: "Emerald", color: "#009966" },
  { name: "Crimson", color: "#dc2626" },
  { name: "Slate", color: "#64748b" },
  { name: "White", color: "#ffffff" },
];

const HIGHLIGHT_PALETTE = [
  { name: "None", color: "transparent" },
  { name: "Gold Tint", color: "rgba(197, 168, 92, 0.25)" },
  { name: "Yellow", color: "rgba(254, 240, 138, 0.5)" },
  { name: "Emerald Tint", color: "rgba(16, 185, 129, 0.25)" },
  { name: "Rose Tint", color: "rgba(244, 63, 94, 0.2)" },
  { name: "Cyan Tint", color: "rgba(6, 182, 212, 0.2)" },
];

const FONT_FAMILIES = [
  { name: "Default (Outfit)", value: "inherit" },
  { name: "Georgia (Serif)", value: "Georgia, serif" },
  { name: "Times New Roman", value: "'Times New Roman', serif" },
  { name: "Arial (Sans)", value: "Arial, sans-serif" },
  { name: "Verdana", value: "Verdana, sans-serif" },
  { name: "Courier New (Mono)", value: "'Courier New', monospace" },
  { name: "Trebuchet MS", value: "'Trebuchet MS', sans-serif" },
];

export default function BlogRichTextEditor({
  value,
  onChange,
  placeholder = "Write your detailed article content here...",
  minHeight = "240px"
}: BlogRichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const [showColorDropdown, setShowColorDropdown] = useState(false);
  const [showHighlightDropdown, setShowHighlightDropdown] = useState(false);
  const [customColor, setCustomColor] = useState("#c5a85c");
  const [selectedFont, setSelectedFont] = useState("inherit");
  const [selectedHeading, setSelectedHeading] = useState("p");
  const [wordCount, setWordCount] = useState(0);

  // Sync incoming value to contentEditable div only when different (avoids cursor jumping)
  useEffect(() => {
    if (editorRef.current && editorRef.current.innerHTML !== value) {
      editorRef.current.innerHTML = value || "";
      updateStats(value || "");
    }
  }, [value]);

  const updateStats = useCallback((html: string) => {
    const textOnly = html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
    const count = textOnly ? textOnly.split(" ").length : 0;
    setWordCount(count);
  }, []);

  const handleInput = () => {
    if (!editorRef.current) return;
    const html = editorRef.current.innerHTML;
    updateStats(html);
    onChange(html);
  };

  // Safe document.execCommand wrapper
  const executeCommand = (command: string, arg: string | undefined = undefined) => {
    if (typeof document === "undefined") return;
    editorRef.current?.focus();
    document.execCommand(command, false, arg);
    handleInput();
  };

  // Heading / Block Format
  const handleHeadingChange = (tag: string) => {
    setSelectedHeading(tag);
    if (tag === "p") {
      executeCommand("formatBlock", "<p>");
    } else {
      executeCommand("formatBlock", `<${tag}>`);
    }
  };

  // Font family change
  const handleFontChange = (font: string) => {
    setSelectedFont(font);
    executeCommand("fontName", font);
  };

  // Insert Link
  const handleInsertLink = () => {
    const url = prompt("Enter web link URL (https://...):");
    if (url) {
      executeCommand("createLink", url);
    }
  };

  return (
    <div className="rounded-xl border border-border-base bg-muted-bg/30 overflow-hidden shadow-sm transition-all focus-within:border-gold/60 focus-within:ring-1 focus-within:ring-gold/30">
      
      {/* ======================================================== */}
      {/* RICH TEXT FORMATTING TOOLBAR                             */}
      {/* ======================================================== */}
      <div className="flex flex-wrap items-center gap-1 p-2 bg-muted-bg border-b border-border-base text-xs">
        
        {/* 1. Heading Selector */}
        <select
          value={selectedHeading}
          onChange={(e) => handleHeadingChange(e.target.value)}
          className="text-xs rounded-md border border-border-base bg-background px-2 py-1 text-foreground font-semibold outline-none focus:border-gold cursor-pointer"
          title="Text Style & Headings"
        >
          <option value="p">Paragraph (Normal)</option>
          <option value="h2">Heading 2 (Large)</option>
          <option value="h3">Heading 3 (Medium)</option>
          <option value="h4">Heading 4 (Small)</option>
        </select>

        {/* 2. Font Family Selector */}
        <select
          value={selectedFont}
          onChange={(e) => handleFontChange(e.target.value)}
          className="text-xs rounded-md border border-border-base bg-background px-2 py-1 text-foreground font-semibold outline-none focus:border-gold cursor-pointer max-w-[130px] truncate"
          title="Font Family"
        >
          {FONT_FAMILIES.map((f) => (
            <option key={f.value} value={f.value}>
              {f.name}
            </option>
          ))}
        </select>

        <div className="h-4 w-px bg-border-base mx-1" />

        {/* 3. Text Style Buttons */}
        <button
          type="button"
          onMouseDown={(e) => { e.preventDefault(); executeCommand("bold"); }}
          className="p-1.5 rounded hover:bg-background text-muted-text hover:text-foreground font-bold transition-colors cursor-pointer"
          title="Bold (Ctrl+B)"
        >
          <Bold className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onMouseDown={(e) => { e.preventDefault(); executeCommand("italic"); }}
          className="p-1.5 rounded hover:bg-background text-muted-text hover:text-foreground italic transition-colors cursor-pointer"
          title="Italic (Ctrl+I)"
        >
          <Italic className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onMouseDown={(e) => { e.preventDefault(); executeCommand("underline"); }}
          className="p-1.5 rounded hover:bg-background text-muted-text hover:text-foreground underline transition-colors cursor-pointer"
          title="Underline (Ctrl+U)"
        >
          <Underline className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onMouseDown={(e) => { e.preventDefault(); executeCommand("strikeThrough"); }}
          className="p-1.5 rounded hover:bg-background text-muted-text hover:text-foreground line-through transition-colors cursor-pointer"
          title="Strikethrough"
        >
          <Strikethrough className="w-3.5 h-3.5" />
        </button>

        <div className="h-4 w-px bg-border-base mx-1" />

        {/* 4. Text Color Picker with Luxury Presets */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setShowColorDropdown(!showColorDropdown);
              setShowHighlightDropdown(false);
            }}
            className="p-1.5 rounded hover:bg-background text-muted-text hover:text-gold flex items-center space-x-1 transition-colors cursor-pointer"
            title="Text Color"
          >
            <Palette className="w-3.5 h-3.5" />
            <span className="text-[9px] font-bold">Color</span>
          </button>

          {showColorDropdown && (
            <div className="absolute left-0 top-full mt-1.5 z-30 p-2.5 rounded-xl border border-border-base bg-slate-900 shadow-2xl glass space-y-2 min-w-[170px] animate-in fade-in duration-150">
              <span className="text-[10px] font-bold uppercase text-muted-text block">Luxury Colors</span>
              <div className="grid grid-cols-4 gap-1.5">
                {LUXURY_PALETTE.map((p) => (
                  <button
                    key={p.name}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      executeCommand("foreColor", p.color);
                      setShowColorDropdown(false);
                    }}
                    className="w-6 h-6 rounded-md border border-white/20 hover:scale-110 transition-transform cursor-pointer shadow"
                    style={{ backgroundColor: p.color === "inherit" ? "#94a3b8" : p.color }}
                    title={p.name}
                  />
                ))}
              </div>
              <div className="pt-2 border-t border-white/10 flex items-center justify-between">
                <span className="text-[9px] text-muted-text font-bold">Custom:</span>
                <input
                  type="color"
                  value={customColor}
                  onChange={(e) => {
                    setCustomColor(e.target.value);
                    executeCommand("foreColor", e.target.value);
                  }}
                  className="w-7 h-5 rounded cursor-pointer bg-transparent border-0"
                  title="Pick Any Hex Color"
                />
              </div>
            </div>
          )}
        </div>

        {/* 5. Highlight Background Color */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setShowHighlightDropdown(!showHighlightDropdown);
              setShowColorDropdown(false);
            }}
            className="p-1.5 rounded hover:bg-background text-muted-text hover:text-gold flex items-center space-x-1 transition-colors cursor-pointer"
            title="Highlight Text"
          >
            <Highlighter className="w-3.5 h-3.5" />
            <span className="text-[9px] font-bold">Highlight</span>
          </button>

          {showHighlightDropdown && (
            <div className="absolute left-0 top-full mt-1.5 z-30 p-2.5 rounded-xl border border-border-base bg-slate-900 shadow-2xl glass space-y-2 min-w-[170px] animate-in fade-in duration-150">
              <span className="text-[10px] font-bold uppercase text-muted-text block">Highlight Tint</span>
              <div className="grid grid-cols-3 gap-1.5">
                {HIGHLIGHT_PALETTE.map((h) => (
                  <button
                    key={h.name}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      executeCommand("hiliteColor", h.color);
                      setShowHighlightDropdown(false);
                    }}
                    className="h-6 rounded-md border border-white/20 hover:scale-105 transition-transform cursor-pointer shadow text-[9px] font-bold text-white flex items-center justify-center truncate px-1"
                    style={{ backgroundColor: h.color === "transparent" ? "#334155" : h.color }}
                    title={h.name}
                  >
                    {h.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="h-4 w-px bg-border-base mx-1" />

        {/* 6. Alignment & Lists */}
        <button
          type="button"
          onMouseDown={(e) => { e.preventDefault(); executeCommand("justifyLeft"); }}
          className="p-1.5 rounded hover:bg-background text-muted-text hover:text-foreground transition-colors cursor-pointer"
          title="Align Left"
        >
          <AlignLeft className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onMouseDown={(e) => { e.preventDefault(); executeCommand("justifyCenter"); }}
          className="p-1.5 rounded hover:bg-background text-muted-text hover:text-foreground transition-colors cursor-pointer"
          title="Align Center"
        >
          <AlignCenter className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onMouseDown={(e) => { e.preventDefault(); executeCommand("justifyRight"); }}
          className="p-1.5 rounded hover:bg-background text-muted-text hover:text-foreground transition-colors cursor-pointer"
          title="Align Right"
        >
          <AlignRight className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onMouseDown={(e) => { e.preventDefault(); executeCommand("insertUnorderedList"); }}
          className="p-1.5 rounded hover:bg-background text-muted-text hover:text-foreground transition-colors cursor-pointer"
          title="Bullet List"
        >
          <List className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onMouseDown={(e) => { e.preventDefault(); executeCommand("insertOrderedList"); }}
          className="p-1.5 rounded hover:bg-background text-muted-text hover:text-foreground transition-colors cursor-pointer"
          title="Numbered List"
        >
          <ListOrdered className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onMouseDown={(e) => { e.preventDefault(); executeCommand("formatBlock", "<blockquote>"); }}
          className="p-1.5 rounded hover:bg-background text-muted-text hover:text-foreground transition-colors cursor-pointer"
          title="Blockquote"
        >
          <Quote className="w-3.5 h-3.5" />
        </button>

        <div className="h-4 w-px bg-border-base mx-1" />

        {/* 7. Link & Clear Formatting */}
        <button
          type="button"
          onMouseDown={(e) => { e.preventDefault(); handleInsertLink(); }}
          className="p-1.5 rounded hover:bg-background text-muted-text hover:text-gold transition-colors cursor-pointer"
          title="Insert Hyperlink"
        >
          <LinkIcon className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onMouseDown={(e) => { e.preventDefault(); executeCommand("removeFormat"); }}
          className="p-1.5 rounded hover:bg-background text-muted-text hover:text-red-400 transition-colors cursor-pointer"
          title="Clear Formatting"
        >
          <RemoveFormatting className="w-3.5 h-3.5" />
        </button>

      </div>

      {/* ======================================================== */}
      {/* EDITABLE CONTENT CANVAS                                   */}
      {/* ======================================================== */}
      <div
        ref={editorRef}
        contentEditable
        onInput={handleInput}
        onBlur={handleInput}
        style={{ minHeight }}
        className="w-full p-4 text-xs sm:text-sm text-foreground bg-background/50 outline-none overflow-y-auto leading-relaxed prose prose-slate dark:prose-invert max-w-none focus:bg-background transition-colors"
        data-placeholder={placeholder}
      />

      {/* Footer Info: Word count & read time */}
      <div className="px-4 py-1.5 bg-muted-bg/80 border-t border-border-base flex items-center justify-between text-[10px] text-muted-text">
        <span className="flex items-center space-x-2">
          <span>HTML Editor Mode</span>
          <span>•</span>
          <span>{wordCount} words</span>
          <span>•</span>
          <span>{Math.max(1, Math.ceil(wordCount / 180))} min read</span>
        </span>
        <span className="text-emerald-500 font-bold">Auto-formatting Active ✓</span>
      </div>

    </div>
  );
}
