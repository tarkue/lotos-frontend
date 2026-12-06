import type { ReactNode } from "react";

export function CodeWithLineNumbers({
  lineCount,
  children,
}: {
  lineCount: number;
  children: ReactNode;
}) {
  return (
    <div className="code-line-layout grid grid-cols-[auto_minmax(0,1fr)] bg-base-raised font-mono text-sm leading-6">
      <div
        aria-hidden="true"
        contentEditable={false}
        className="select-none border-r border-base-border px-3 py-2 text-right tabular-nums text-dark-gray"
      >
        {Array.from({ length: lineCount }, (_, index) => (
          <div key={index}>{index + 1}</div>
        ))}
      </div>
      {children}
    </div>
  );
}

export function NumberedCode({
  language,
  source,
  children,
}: {
  language?: string;
  source: string;
  children: ReactNode;
}) {
  const lineCount = source.replace(/\n$/, "").split("\n").length;

  return (
    <figure className="numbered-code my-3 overflow-hidden rounded-xl border border-base-border bg-base-raised">
      <figcaption className="border-b border-base-border px-3 py-1.5 font-mono text-xs font-medium uppercase text-dark-gray">
        {language === "plaintext" || !language ? "Код" : language}
      </figcaption>
      <CodeWithLineNumbers lineCount={lineCount}>
        <pre>{children}</pre>
      </CodeWithLineNumbers>
    </figure>
  );
}
