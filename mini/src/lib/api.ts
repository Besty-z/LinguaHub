import { config } from '../config';
import { logout, token } from './session';
import { SseParser, StreamEvent, Utf8Decoder } from './stream';
export class ApiError extends Error { constructor(message: string, public status: number) { super(message); } }
export function message(data: unknown): string {
  const detail = (data as {detail?:unknown})?.detail;
  return typeof detail === 'string' ? detail : Array.isArray(detail) ? '输入信息不合法，请检查后重试' : '请求失败，请稍后重试';
}
export function unauthorized(status: number): void {
  if (status === 401 && token()) { logout(); wx.reLaunch({url:'/pages/auth/index'}); }
}
export function mediaUrl(path: string): string {
  if (!path) return '';
  if (path.startsWith('/')) return config.apiBase + path;
  if (/^https:\/\//.test(path) || (config.development && /^http:\/\//.test(path))) return path;
  throw new Error('音频地址无效');
}
export function request<T>(path: string, method: 'GET'|'POST'|'PATCH'|'DELETE'='GET', data?: unknown): Promise<T> {
  return new Promise((resolve,reject)=>{
    // wx.request excludes PATCH. POST aliases retain identical server validation and ownership.
    wx.request({url:config.apiBase+path, method:method==='PATCH'?'POST':method, data:data as WechatMiniprogram.IAnyObject,
      timeout:30000, header:{'Content-Type':'application/json', ...(token()?{Authorization:`Bearer ${token()}`}:{})},
      success(res) {
        if (res.statusCode>=200 && res.statusCode<300) resolve(res.data as T);
        else { unauthorized(res.statusCode); reject(new ApiError(message(res.data),res.statusCode)); }
      }, fail(){reject(new ApiError('无法连接学习服务，请检查网络与服务器配置',0));},
    });
  });
}
export function streamPost(path: string, data: unknown, emit:(event:StreamEvent)=>void): {done:Promise<void>; cancel:()=>void} {
  let task: WechatMiniprogram.RequestTask;
  let settled=false, status=0, received=false, errorBody='';
  let fail: (reason:Error)=>void = ()=>{};
  const decoder=new Utf8Decoder();
  const done=new Promise<void>((resolve,reject)=>{
    fail=(error)=>{if(!settled){settled=true;reject(error);}};
    const parser=new SseParser(emit);
    task=wx.request({url:config.apiBase+path, method:'POST', data:data as WechatMiniprogram.IAnyObject,
      enableChunked:true, responseType:'arraybuffer', timeout:120000,
      header:{'Content-Type':'application/json',Accept:'text/event-stream',...(token()?{Authorization:`Bearer ${token()}`}:{})},
      success(res){
        if(settled) return;
        status=res.statusCode;
        try {
          if(status<200 || status>=300){
            unauthorized(status);
            let body:unknown={};
            try { body=JSON.parse(errorBody || (typeof res.data==='string'?res.data:new Utf8Decoder().decode(res.data as ArrayBuffer,true))); } catch { /* safe default */ }
            throw new ApiError(message(body),status);
          }
          if(!received && res.data instanceof ArrayBuffer) parser.feed(decoder.decode(res.data));
          parser.feed(decoder.decode(new ArrayBuffer(0),true),true);
          settled=true;resolve();
        } catch(error){fail(error instanceof Error?error:new Error('生成失败'));}
      }, fail(){fail(new ApiError('生成连接中断，请重试；已输入内容仍保留',0));},
    });
    task.onHeadersReceived(res=>{status=res.statusCode;});
    task.onChunkReceived(res=>{
      if(settled) return;
      if(status && (status<200 || status>=300)) {
        if(errorBody.length<65536)errorBody+=decoder.decode(res.data);
        return;
      }
      try {received=true;parser.feed(decoder.decode(res.data));}
      catch(error){fail(error instanceof Error?error:new Error('生成失败'));task.abort();}
    });
  });
  return {done,cancel(){fail(new Error('已停止生成；可在历史中核对保存结果'));task?.abort();}};
}
