export class Utf8Decoder {
  private pending: number[] = [];
  decode(input: ArrayBuffer, final = false): string {
    const bytes = this.pending.concat(Array.from(new Uint8Array(input)));
    this.pending = [];
    let result = '';
    for (let i=0; i<bytes.length;) {
      const first = bytes[i];
      const count = first < 0x80 ? 1 : first >= 0xc2 && first <= 0xdf ? 2 : first >= 0xe0 && first <= 0xef ? 3 : first >= 0xf0 && first <= 0xf4 ? 4 : 0;
      if (!count) { result += '\ufffd'; i++; continue; }
      if (i + count > bytes.length) {
        if (final) result += '\ufffd'; else this.pending = bytes.slice(i);
        break;
      }
      let code = first & (count === 1 ? 0x7f : (1 << (7-count))-1);
      let valid = true;
      for (let j=1;j<count;j++) { if ((bytes[i+j] & 0xc0) !== 0x80) valid=false; code=(code<<6)|(bytes[i+j]&63); }
      if (!valid || (count===2 && code<0x80) || (count===3 && code<0x800) || (count===4 && code<0x10000) || code>0x10ffff || (code>=0xd800 && code<=0xdfff)) {
        result+='\ufffd'; i++; continue;
      }
      result += String.fromCodePoint(code); i += count;
    }
    return result;
  }
}
export type StreamEvent = { type:'delta'; content:string } | { type:'complete'; result?:unknown } | { type:'error'; message:string };
export class SseParser {
  private buffer = '';
  complete = false;
  constructor(private emit: (event: StreamEvent)=>void) {}
  feed(text: string, final = false): void {
    this.buffer += text;
    if (this.buffer.length > 1024*1024) throw new Error('AI 响应过大，请重新开始');
    const frames = this.buffer.split(/\r?\n\r?\n/);
    this.buffer = frames.pop() || '';
    if (final && this.buffer.trim()) { frames.push(this.buffer); this.buffer=''; }
    for (const frame of frames) {
      const data = frame.split(/\r?\n/).filter(line=>line.startsWith('data:')).map(line=>line.slice(5).trimStart()).join('\n');
      if (!data || this.complete) continue;
      let event: StreamEvent;
      try { event=JSON.parse(data); } catch { throw new Error('AI 流式响应格式异常，请重试'); }
      if (event.type === 'error') throw new Error(event.message || 'AI 服务暂不可用');
      if (event.type === 'delta' && typeof event.content !== 'string') throw new Error('AI 流式内容无效');
      if (event.type === 'complete') this.complete=true;
      this.emit(event);
    }
    if (final && !this.complete) throw new Error('生成中断，请重试；已输入内容仍保留');
  }
}
