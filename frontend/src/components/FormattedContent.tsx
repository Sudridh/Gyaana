import katex from "katex";
import type { ReactNode } from "react";

const LITERAL_NEWLINE_RE =
  /\\n(?!(?:eq|e\b|u\b|abla|ot|eg|ewline|oindent|ormalsize|atural|less|gtr|leq|geq|sim|mid|parallel|exists|i\b|olimits|onumber|otag))/g;
const BROKEN_DISPLAY_CLOSE_RE = /(\$\$[^\n$]+?)\$-/g;
const STANDALONE_BOLD_SECTION_RE = /^\*\*([^*]+)\*\*:?\s*$/;

const KNOWN_LATEX_CMD_RE =
  /\\(?:frac|dfrac|tfrac|sqrt|pm|mp|text|mathrm|mathbf|mathit|mathbb|mathcal|arg|left|right|pi|theta|alpha|beta|gamma|delta|Delta|epsilon|lambda|mu|nu|rho|sigma|omega|Omega|phi|Phi|psi|sin|cos|tan|cot|sec|csc|log|ln|lim|int|iint|sum|prod|vec|hat|bar|tilde|overline|underline|cdot|times|div|leq|le|geq|ge|neq|ne|approx|equiv|propto|infty|partial|nabla|implies|Rightarrow|rightarrow|to|in|notin|subset|cup|cap|binom|det|adj|matrix|begin|end|degree|circ|angle|perp|parallel|therefore|because|quad|qquad)(?![a-zA-Z])/;

const EXISTING_DELIM_RE =
  /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$(?!\s)(?:\\.|[^$\n])+?(?<!\s)\$|`[^`\n]+`)/g;

const BARE_BRACED_EXP_RE =
  /(?:\([^()\n]+\)|[A-Za-z0-9]+)(?:[\^_]\{[^{}\n]+\})+(?:[\^_][A-Za-z0-9]+)*/g;

/**
 * Consume a balanced `{...}` group starting at `start` (must point to `{`).
 * Returns index just past the matching `}`, or `start + 1` if unbalanced.
 */
function skipBracedGroup(text: string, start: number): number {
  let depth = 0;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) return i + 1;
    }
  }
  return start + 1;
}

/**
 * Consume a single LaTeX command starting at `\` along with its attached
 * braced arguments (e.g., `\frac{z-1}{z+1}`, `\text{adj } A`).
 */
function consumeLatexCommand(text: string, start: number): number {
  let i = start + 1;
  while (i < text.length && /[a-zA-Z]/.test(text[i])) i++;
  if (i === start + 1 && i < text.length) i++; // single-symbol command like \, or \;
  // Attach immediate { ... } or [ ... ] argument groups.
  while (i < text.length) {
    if (text[i] === "{") {
      i = skipBracedGroup(text, i);
    } else if (text[i] === "[" && text[start + 1] === "s") {
      // Optional root index for \sqrt[n]{x}
      const close = text.indexOf("]", i + 1);
      if (close === -1 || close - i > 12) break;
      i = close + 1;
    } else {
      break;
    }
  }
  return i;
}

function countProseWords(text: string): number {
  const withoutCmds = text.replace(/\\[a-zA-Z]+\{[^}]*\}/g, " ").replace(/\\[a-zA-Z]+/g, " ");
  const words = withoutCmds.match(/\b[a-zA-Z]{3,}\b/g);
  return words ? words.length : 0;
}

function wrapBareLatexInPlainLine(line: string): string {
  if (!KNOWN_LATEX_CMD_RE.test(line)) {
    // Wrap standalone braced exponents/subscripts like (1 + i)^{1/3} or 10^{-3}.
    if (!/[\^_]\{/.test(line)) return line;
    return line.replace(BARE_BRACED_EXP_RE, (m) => `$${m}$`);
  }

  // Whole-line math option (e.g., `\pm 4`, `\frac{\pi}{2}`, `2\sqrt{3}`).
  const trimmed = line.trim();
  const hasDevanagari = /[\u0900-\u097F]/.test(trimmed);
  if (!hasDevanagari && countProseWords(trimmed) <= 1 && trimmed.length <= 80) {
    const leading = line.slice(0, line.indexOf(trimmed));
    const trailing = line.slice(line.indexOf(trimmed) + trimmed.length);
    return `${leading}$${trimmed}$${trailing}`;
  }

  // Linear O(N) scanner for embedded bare LaTeX spans inside prose lines.
  let out = "";
  let i = 0;
  while (i < line.length) {
    const sub = line.slice(i);
    const cmdMatch = KNOWN_LATEX_CMD_RE.exec(sub);
    if (!cmdMatch) {
      out += sub.replace(BARE_BRACED_EXP_RE, (m) => `$${m}$`);
      break;
    }

    const cmdPos = i + cmdMatch.index;

    // Pull back immediately attached left math prefix (e.g. `|`, `(`, `-`, `+`, `2`, `x = `).
    let spanStart = cmdPos;
    while (spanStart > i && /[|([+\-0-9^_]/.test(line[spanStart - 1])) {
      spanStart--;
    }

    // Emit prose before spanStart (wrapping any bare braced exponents like (1+i)^{1/3}).
    const before = line.slice(i, spanStart);
    out += before.replace(BARE_BRACED_EXP_RE, (m) => `$${m}$`);

    // Advance forward consuming chained LaTeX commands, math chars, numbers, and single vars.
    let spanEnd = cmdPos;
    while (spanEnd < line.length) {
      const ch = line[spanEnd];
      if (ch === "\\") {
        const nextEnd = consumeLatexCommand(line, spanEnd);
        spanEnd = nextEnd;
        continue;
      }
      if (ch === "{") {
        spanEnd = skipBracedGroup(line, spanEnd);
        continue;
      }
      if (/[0-9=+\-*/^_|()[\].,:']/.test(ch)) {
        spanEnd++;
        continue;
      }
      if (ch === " ") {
        // Peek ahead: keep space only if followed by math continuation (command, operator, number, single var, or `|` / `(`).
        const rest = line.slice(spanEnd).match(/^ +(\\[a-zA-Z]|[=+\-*/^_|()0-9]|[A-Za-z](?![a-zA-Z]))/);
        if (rest) {
          spanEnd += rest[0].length - (rest[1].length > 1 ? rest[1].length : 1);
          continue;
        }
        break;
      }
      // Single-letter variable (not the start of an English word like "is", "represents", "then").
      if (/[A-Za-z]/.test(ch)) {
        const next = line[spanEnd + 1] ?? "";
        if (!/[A-Za-z]/.test(next)) {
          spanEnd++;
          continue;
        }
        break;
      }
      break;
    }

    // Trim trailing prose punctuation / spaces outside the `$...$` delimiters.
    let core = line.slice(spanStart, spanEnd);
    let trail = "";
    const trailMatch = core.match(/([.,;:\s]+)$/);
    if (trailMatch) {
      trail = trailMatch[1];
      core = core.slice(0, -trail.length);
    }

    if (core) {
      out += `$${core}$${trail}`;
    } else {
      out += line.slice(spanStart, spanEnd);
    }
    i = spanEnd;
  }

  return out;
}

/**
 * Wraps bare undelimited LaTeX expressions in plain text segments without touching
 * existing `$...$`, `$$...$$`, `\(...\)`, `\[...\]`, or backtick code spans.
 */
function wrapBareLatex(text: string): string {
  if (!text.includes("\\") && !/[\^_]\{/.test(text)) return text;
  const parts = text.split(EXISTING_DELIM_RE);
  return parts
    .map((part, idx) => {
      // Odd indices are captured already-delimited math/code tokens.
      if (idx % 2 === 1) return part;
      return part
        .split("\n")
        .map((line) => wrapBareLatexInPlainLine(line))
        .join("\n");
    })
    .join("");
}

/**
 * Defensively normalizes previously saved or model-escaped text so literal `\n`
 * sequences, broken `$$...$-` closers, bare quiz LaTeX, and cramped display equations
 * always render cleanly.
 */
function normalizeFormattedText(raw: string): string {
  let out = raw.replace(/\r\n/g, "\n");
  out = out.replace(LITERAL_NEWLINE_RE, "\n");
  out = out.replace(BROKEN_DISPLAY_CLOSE_RE, "$1$$");
  out = wrapBareLatex(out);
  // Ensure standalone $$...$$ blocks sit on their own lines so they render as equation boxes.
  out = out.replace(/([^\n])\s*(\$\$[\s\S]+?\$\$)/g, "$1\n\n$2");
  out = out.replace(/(\$\$[\s\S]+?\$\$)\s*([^\n])/g, "$1\n\n$2");
  return out;
}

function renderKatexHtml(expr: string, displayMode: boolean): string {
  try {
    return katex.renderToString(expr.trim(), {
      displayMode,
      throwOnError: false,
      strict: false,
      trust: false,
    });
  } catch {
    return "";
  }
}

/**
 * Renders inline LaTeX ($...$, \(...\)), **bold**, *italic*, and `code` spans safely.
 */
function renderInlineTokens(segment: string, keyPrefix: string): ReactNode[] {
  // Priority order: display math inside line, inline \(...\), inline $...$, `code`, **bold**, *italic*
  const tokenRegex =
    /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$(?!\s)(?:\\.|[^$\n])+?(?<!\s)\$|`[^`\n]+`|\*\*[^*\n]+?\*\*|\*[^*\n]+?\*)/g;

  const nodes: ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = tokenRegex.exec(segment)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(
        <span key={`${keyPrefix}-t-${idx++}`}>
          {segment.slice(lastIndex, match.index)}
        </span>,
      );
    }

    const tok = match[0];
    if (tok.startsWith("$$") && tok.endsWith("$$")) {
      const html = renderKatexHtml(tok.slice(2, -2), true);
      nodes.push(
        <span
          key={`${keyPrefix}-bm-${idx++}`}
          className="my-2 block overflow-x-auto rounded-2xl border border-outline-variant/65 bg-surface-container-low/85 px-4 py-3 text-center"
          dangerouslySetInnerHTML={{ __html: html }}
        />,
      );
    } else if (tok.startsWith("\\[") && tok.endsWith("\\]")) {
      const html = renderKatexHtml(tok.slice(2, -2), true);
      nodes.push(
        <span
          key={`${keyPrefix}-bm-${idx++}`}
          className="my-2 block overflow-x-auto rounded-2xl border border-outline-variant/65 bg-surface-container-low/85 px-4 py-3 text-center"
          dangerouslySetInnerHTML={{ __html: html }}
        />,
      );
    } else if (tok.startsWith("\\(") && tok.endsWith("\\)")) {
      const html = renderKatexHtml(tok.slice(2, -2), false);
      nodes.push(
        <span
          key={`${keyPrefix}-im-${idx++}`}
          dangerouslySetInnerHTML={{ __html: html }}
        />,
      );
    } else if (tok.startsWith("$") && tok.endsWith("$") && tok.length > 2) {
      const inner = tok.slice(1, -1);
      const html = renderKatexHtml(inner, false);
      nodes.push(
        <span
          key={`${keyPrefix}-im-${idx++}`}
          dangerouslySetInnerHTML={{ __html: html }}
        />,
      );
    } else if (tok.startsWith("`") && tok.endsWith("`")) {
      nodes.push(
        <code
          key={`${keyPrefix}-c-${idx++}`}
          className="font-mono text-[0.9em] bg-surface-container text-primary px-1.5 py-0.5 rounded-sm border border-outline-variant/70"
        >
          {tok.slice(1, -1)}
        </code>,
      );
    } else if (tok.startsWith("**") && tok.endsWith("**")) {
      nodes.push(
        <strong key={`${keyPrefix}-b-${idx++}`} className="font-semibold text-on-surface">
          {renderInlineTokens(tok.slice(2, -2), `${keyPrefix}-b${idx}`)}
        </strong>,
      );
    } else if (tok.startsWith("*") && tok.endsWith("*")) {
      nodes.push(
        <em key={`${keyPrefix}-i-${idx++}`} className="italic">
          {tok.slice(1, -1)}
        </em>,
      );
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < segment.length) {
    nodes.push(<span key={`${keyPrefix}-tail`}>{segment.slice(lastIndex)}</span>);
  }

  return nodes;
}

function isFinalAnswerHeading(text: string): boolean {
  const low = text.toLowerCase();
  return low.includes("final answer") || text.includes("अन्तिम उत्तर");
}

function isBoldStepOrSectionLine(line: string): boolean {
  const match = line.trim().match(STANDALONE_BOLD_SECTION_RE);
  if (!match) return false;
  const inner = match[1].trim();
  return (
    /^\d+[.)]\s+/.test(inner) ||
    /^(step|given|formula|concept|solution|final answer|verification|check|method)\b/i.test(
      inner,
    ) ||
    inner.includes("अन्तिम उत्तर") ||
    inner.includes("चरण")
  );
}

/**
 * Compact inline text renderer with KaTeX math support (for MCQ options, prompts, hints, etc.).
 */
export function InlineMathText({
  text,
  className = "",
}: {
  text: string;
  className?: string;
}) {
  const normalized = normalizeFormattedText(text);
  return <span className={className}>{renderInlineTokens(normalized, "inline")}</span>;
}

/**
 * Rich textbook-style block renderer supporting KaTeX display equation cards,
 * Markdown headings, step labels, bullet & numbered lists, bold/italic, and inline code.
 */
export function FormattedContent({
  text,
  className = "",
}: {
  text: string;
  className?: string;
}) {
  const normalized = normalizeFormattedText(text);
  // Split out fenced display-math blocks ($$...$$ or \[...\]) first so multi-line equations stay intact.
  const blockRegex = /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\])/g;
  const chunks = normalized.split(blockRegex);

  return (
    <div className={`space-y-3 text-sm leading-relaxed ${className}`}>
      {chunks.map((chunk, cIdx) => {
        if (!chunk) return null;
        if (
          (chunk.startsWith("$$") && chunk.endsWith("$$")) ||
          (chunk.startsWith("\\[") && chunk.endsWith("\\]"))
        ) {
          const expr = chunk.slice(2, -2);
          const html = renderKatexHtml(expr, true);
          return (
            <div
              key={`math-${cIdx}`}
              className="my-2.5 overflow-x-auto rounded-2xl border border-outline-variant/65 bg-surface-container-low/85 px-4 py-3 text-center"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        }

        const paragraphs = chunk.split(/\n{2,}/);
        return (
          <div key={`grp-${cIdx}`} className="space-y-3">
            {paragraphs.map((rawPara, pIdx) => {
              const para = rawPara.trim();
              if (!para) return null;
              const lines = para.split("\n");

              // Line-by-line block parser so `### Headings`, step lines, and lists render cleanly
              // even when immediately adjacent without a blank line.
              const elements: ReactNode[] = [];
              let listBuf: { kind: "ul" | "ol"; items: string[] } | null = null;
              let paraBuf: string[] = [];

              const flushList = (keySuffix: string) => {
                if (!listBuf) return;
                if (listBuf.kind === "ul") {
                  elements.push(
                    <ul
                      key={`ul-${cIdx}-${pIdx}-${keySuffix}`}
                      className="list-disc pl-5 space-y-1.5 text-on-surface"
                    >
                      {listBuf.items.map((item, lIdx) => (
                        <li key={lIdx} className="leading-relaxed">
                          {renderInlineTokens(item, `ul-${cIdx}-${pIdx}-${keySuffix}-${lIdx}`)}
                        </li>
                      ))}
                    </ul>,
                  );
                } else {
                  elements.push(
                    <ol
                      key={`ol-${cIdx}-${pIdx}-${keySuffix}`}
                      className="list-decimal pl-5 space-y-1.5 text-on-surface"
                    >
                      {listBuf.items.map((item, lIdx) => (
                        <li key={lIdx} className="leading-relaxed">
                          {renderInlineTokens(item, `ol-${cIdx}-${pIdx}-${keySuffix}-${lIdx}`)}
                        </li>
                      ))}
                    </ol>,
                  );
                }
                listBuf = null;
              };

              const flushPara = (keySuffix: string) => {
                if (paraBuf.length === 0) return;
                const snapshot = paraBuf;
                elements.push(
                  <p
                    key={`p-${cIdx}-${pIdx}-${keySuffix}`}
                    className="whitespace-pre-wrap leading-relaxed"
                  >
                    {snapshot.map((line, lIdx) => (
                      <span key={lIdx}>
                        {renderInlineTokens(line, `p-${cIdx}-${pIdx}-${keySuffix}-${lIdx}`)}
                        {lIdx < snapshot.length - 1 && <br />}
                      </span>
                    ))}
                  </p>,
                );
                paraBuf = [];
              };

              lines.forEach((line, lIdx) => {
                if (/^#{1,4}\s+/.test(line)) {
                  flushPara(`h-${lIdx}`);
                  flushList(`h-${lIdx}`);
                  const headingText = line.replace(/^#{1,4}\s+/, "");
                  const finalAns = isFinalAnswerHeading(headingText);
                  elements.push(
                    <h4
                      key={`h-${cIdx}-${pIdx}-${lIdx}`}
                      className={
                        finalAns
                          ? "mt-3 first:mt-0 mb-1.5 inline-flex items-center gap-2 rounded-full border border-accent/30 bg-accent-subtle px-3 py-1 font-display text-xs font-extrabold uppercase tracking-wider text-accent"
                          : "mt-3 first:mt-0 mb-1.5 font-display text-sm font-extrabold tracking-tight text-primary flex items-center gap-2"
                      }
                    >
                      {renderInlineTokens(headingText, `h-${cIdx}-${pIdx}-${lIdx}`)}
                    </h4>,
                  );
                } else if (isBoldStepOrSectionLine(line)) {
                  flushPara(`bsec-${lIdx}`);
                  flushList(`bsec-${lIdx}`);
                  const cleanText = line.trim().replace(STANDALONE_BOLD_SECTION_RE, "$1");
                  const finalAns = isFinalAnswerHeading(cleanText);
                  elements.push(
                    <div
                      key={`bsec-${cIdx}-${pIdx}-${lIdx}`}
                      className={
                        finalAns
                          ? "mt-3 first:mt-0 mb-1 inline-flex items-center gap-2 rounded-full border border-accent/30 bg-accent-subtle px-3 py-1 font-display text-xs font-extrabold uppercase tracking-wider text-accent"
                          : "mt-3 first:mt-0 mb-1 font-display text-[13px] font-extrabold tracking-tight text-primary"
                      }
                    >
                      {renderInlineTokens(cleanText, `bsec-${cIdx}-${pIdx}-${lIdx}`)}
                    </div>,
                  );
                } else if (/^\s*[-*•]\s+/.test(line)) {
                  flushPara(`ul-${lIdx}`);
                  if (!listBuf || listBuf.kind !== "ul") {
                    flushList(`ul-${lIdx}`);
                    listBuf = { kind: "ul", items: [] };
                  }
                  listBuf.items.push(line.replace(/^\s*[-*•]\s+/, ""));
                } else if (/^\s*\d+[.)]\s+/.test(line)) {
                  flushPara(`ol-${lIdx}`);
                  if (!listBuf || listBuf.kind !== "ol") {
                    flushList(`ol-${lIdx}`);
                    listBuf = { kind: "ol", items: [] };
                  }
                  listBuf.items.push(line.replace(/^\s*\d+[.)]\s+/, ""));
                } else {
                  flushList(`p-${lIdx}`);
                  paraBuf.push(line);
                }
              });

              flushPara("end");
              flushList("end");

              return (
                <div key={`${cIdx}-${pIdx}`} className="space-y-2.5">
                  {elements}
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
