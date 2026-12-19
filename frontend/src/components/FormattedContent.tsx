import katex from "katex";
import type { ReactNode } from "react";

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
          className="block"
          dangerouslySetInnerHTML={{ __html: html }}
        />,
      );
    } else if (tok.startsWith("\\[") && tok.endsWith("\\]")) {
      const html = renderKatexHtml(tok.slice(2, -2), true);
      nodes.push(
        <span
          key={`${keyPrefix}-bm-${idx++}`}
          className="block"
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
      // Avoid converting currency pairs like "$5 and $10" into math by rejecting plain digits+spaces
      if (/^\d[\d.,]*$/.test(inner.trim())) {
        nodes.push(<span key={`${keyPrefix}-cur-${idx++}`}>{tok}</span>);
      } else {
        const html = renderKatexHtml(inner, false);
        nodes.push(
          <span
            key={`${keyPrefix}-im-${idx++}`}
            dangerouslySetInnerHTML={{ __html: html }}
          />,
        );
      }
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
  return <span className={className}>{renderInlineTokens(text, "inline")}</span>;
}

/**
 * Rich academic block renderer supporting KaTeX display/inline equations,
 * Markdown headings, bullet & numbered lists, bold/italic, and inline code.
 */
export function FormattedContent({
  text,
  className = "",
}: {
  text: string;
  className?: string;
}) {
  // Split out fenced display-math blocks ($$...$$ or \[...\]) first so multi-line equations stay intact.
  const blockRegex = /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\])/g;
  const chunks = text.split(blockRegex);

  return (
    <div className={`space-y-2.5 text-sm leading-relaxed ${className}`}>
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
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        }

        const paragraphs = chunk.split(/\n{2,}/);
        return (
          <div key={`grp-${cIdx}`} className="space-y-2.5">
            {paragraphs.map((rawPara, pIdx) => {
              const para = rawPara.trim();
              if (!para) return null;
              const lines = para.split("\n");

              // Line-by-line block parser so `### Headings` and lists render cleanly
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
                      className="list-disc pl-5 space-y-1 text-on-surface"
                    >
                      {listBuf.items.map((item, lIdx) => (
                        <li key={lIdx}>
                          {renderInlineTokens(item, `ul-${cIdx}-${pIdx}-${keySuffix}-${lIdx}`)}
                        </li>
                      ))}
                    </ul>,
                  );
                } else {
                  elements.push(
                    <ol
                      key={`ol-${cIdx}-${pIdx}-${keySuffix}`}
                      className="list-decimal pl-5 space-y-1 text-on-surface"
                    >
                      {listBuf.items.map((item, lIdx) => (
                        <li key={lIdx}>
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
                  <p key={`p-${cIdx}-${pIdx}-${keySuffix}`} className="whitespace-pre-wrap">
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
                  elements.push(
                    <h4
                      key={`h-${cIdx}-${pIdx}-${lIdx}`}
                      className="text-sm font-semibold text-on-surface pt-1"
                    >
                      {renderInlineTokens(headingText, `h-${cIdx}-${pIdx}-${lIdx}`)}
                    </h4>,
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
                <div key={`${cIdx}-${pIdx}`} className="space-y-2">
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
