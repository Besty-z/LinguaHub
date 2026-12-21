// Small safe Markdown renderer: headings, lists, paragraphs, code and emphasis.
// Raw HTML and arbitrary remote resources are never passed to rich-text.
export function stripFence(value: string): string {
  return value.replace(/^\s*```(?:markdown|md)?\s*\n?/i, '').replace(/\n?```\s*$/, '');
}
const escape = (s: string) => s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
export function markdown(value: string): string {
  return stripFence(value).split('\n').map(line => {
    const heading = /^(#{1,6})\s+(.+)$/.exec(line);
    const safe = escape(heading ? heading[2] : line.replace(/^\s*[-*]\s+/, '• '))
      .replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>').replace(/`([^`]+)`/g,'<code>$1</code>');
    return heading ? `<h${heading[1].length}>${safe}</h${heading[1].length}>` : `<p>${safe || '<br>'}</p>`;
  }).join('');
}
