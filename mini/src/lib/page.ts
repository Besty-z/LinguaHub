import { requireLogin } from './session';
import { exams, examLabels } from './labels';
export type Event = WechatMiniprogram.BaseEvent & { detail: {value: string|number|boolean} };
export const dataset = (event: WechatMiniprogram.BaseEvent): Record<string,string> => event.currentTarget.dataset;
export const textValue = (event: Event): string => String(event.detail.value);
export const id = (value: string): string => encodeURIComponent(value);
export const query = (values:Record<string,string>):string => Object.entries(values).filter(([,v])=>v).map(([k,v])=>`${k}=${id(v)}`).join('&');
export const initial = {loading:false,busy:false,error:'',notice:'',theme:'light',exams,examLabels,examIndex:1};
export interface PageState {
  setData(data:Record<string,unknown>,callback?:()=>void):void;
  data: { busy:boolean; loading:boolean; error:string; [key:string]:unknown };
}
export async function work(page:PageState, action:()=>Promise<void>, loading=false):Promise<void> {
  if(page.data.busy || page.data.loading) return;
  const key=loading?'loading':'busy';
  page.setData({[key]:true,error:'',notice:''});
  try{await action();}catch(error){page.setData({error:error instanceof Error?error.message:'操作失败，请重试'});}
  finally{page.setData({[key]:false});wx.stopPullDownRefresh();}
}
export function theme(page:{setData(data:Record<string,unknown>):void}):void {page.setData({theme:wx.getStorageSync('englishlearn:theme')==='dark'?'dark':'light'});}
export function confirm(title:string,content:string):Promise<boolean>{return new Promise(resolve=>wx.showModal({title,content,success:r=>resolve(r.confirm),fail:()=>resolve(false)}));}
/** 带输入框的确认框：返回输入内容，取消返回 null。 */
export function prompt(title:string,placeholder:string,defaultValue=''):Promise<string|null>{
  return new Promise(resolve=>wx.showModal({title,content:defaultValue,editable:true,placeholderText:placeholder,success:r=>resolve(r.confirm?(r.content??''):null),fail:()=>resolve(null)}));
}
export function enter(page:{setData(data:Record<string,unknown>):void}):boolean {theme(page);return requireLogin();}
export function navigate(url:string):void {
  if (/^\/pages\/(home|plans|assistant|vocabulary|profile)\/index$/.test(url)) wx.switchTab({url});
  else wx.navigateTo({url});
}
