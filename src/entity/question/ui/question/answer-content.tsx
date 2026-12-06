import katex from "katex";
import type { ReactNode } from "react";
import "katex/dist/katex.min.css";

const latexPattern =
  /\\[\\$]|\$\$((?:\\[\s\S]|[^\\$])+)\$\$|\$((?:\\[^\r\n]|[^\\$\r\n])+)\$/g;

export function AnswerContent({ content }: { content: string }) {
  const parts: ReactNode[] = [];
  let end = 0;

  for (const match of content.matchAll(latexPattern)) {
    const [source, displayMath, inlineMath] = match;
    const start = match.index;
    parts.push(content.slice(end, start));
    end = start + source.length;

    const formula = displayMath ?? inlineMath;
    if (formula === undefined) {
      parts.push(source.endsWith("$") ? "$" : source);
      continue;
    }

    let html: string;
    try {
      html = katex.renderToString(formula, {
        trust: false,
        maxExpand: 500,
        maxSize: 20,
      });
    } catch {
      parts.push(source);
      continue;
    }
    parts.push(<span key={start} dangerouslySetInnerHTML={{ __html: html }} />);
  }

  parts.push(content.slice(end));
  return <span className="min-w-0 wrap-anywhere">{parts}</span>;
}
