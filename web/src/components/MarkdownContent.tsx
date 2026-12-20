import type { ReactNode } from "react";

function inlineText(value: string): ReactNode {
  const parts = value.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, index) => part.startsWith("**") && part.endsWith("**")
    ? <strong key={`${part}-${index}`}>{part.slice(2, -2)}</strong>
    : part);
}

/** Minimal safe Markdown display for generated learning notes; renders text only, never raw HTML. */
export default function MarkdownContent({ content }: { content: string }) {
  const normalized = content.replace(/^```(?:markdown)?\s*/i, "").replace(/\s*```\s*$/, "");
  const blocks: ReactNode[] = [];
  let list: string[] = [];
  const flush = () => {
    if (list.length) {
      blocks.push(
        <ul className="mb-2" key={`list-${blocks.length}`}>
          {list.map((item, index) => <li key={`${index}-${item}`}>{inlineText(item)}</li>)}
        </ul>,
      );
      list = [];
    }
  };

  normalized.split(/\r?\n/).forEach((line, index) => {
    const value = line.trim();
    if (!value) return;
    const heading = /^(#{1,4})\s+(.+)$/.exec(value);
    if (heading) {
      flush();
      blocks.push(<h3 className="h6 mt-3 mb-2" key={`h-${index}`}>{heading[2]}</h3>);
    } else if (/^[-*]\s+/.test(value)) {
      list.push(value.replace(/^[-*]\s+/, ""));
    } else {
      flush();
      blocks.push(<p className="mb-2" key={`p-${index}`}>{inlineText(value.replace(/^\d+[.)]\s+/, ""))}</p>);
    }
  });
  flush();
  return <div className="small lh-lg">{blocks}</div>;
}
