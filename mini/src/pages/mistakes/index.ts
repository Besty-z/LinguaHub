import {request,mediaUrl} from '../../lib/api';
import {config} from '../../config';
import {token} from '../../lib/session';
import {lbl} from '../../lib/labels';
import {attachmentKind,openAttachment,ATTACHMENT_EXTENSIONS} from '../../lib/attachment';
import {Question} from '../../types';
import {Event,initial,enter,work,id,textValue,confirm} from '../../lib/page';
interface Mistake{mistake_no:string;status:string;wrong_count:number;source?:string;title?:string|null;note?:string|null;skill_type?:string|null;photo_url?:string|null;created_at?:string;question:(Question&{answer_key:string;explanation:string})|null;statusLabel?:string;skillLabel?:string;photoIsPdf?:boolean}
interface Attempt{attempt_no:string;question_no:string;skill_type:string;exam_track:string;prompt:string;answer:string|null;is_correct:boolean|null;score:number|null;status:string;submitted_at:string;skillLabel?:string;resultLabel?:string}
const skills=['listening','speaking','reading','writing','vocabulary'];
const MAX_ATTACHMENT_BYTES=10*1024*1024;
Page({
 data:{...initial,sourceTab:'online',mode:'review',items:[] as Mistake[],cleared:[],list:[] as Mistake[],history:[] as Attempt[],selected:null as Mistake|null,answer:'',result:'',
   composing:false,title:'',note:'',skillIndex:2,skillLabels:skills.map(lbl),photoPath:'',photoPreview:'',photoFile:'',photoName:'',photoIsPdf:false,uploading:false},
 onShow(){if(enter(this))void this.load();},onPullDownRefresh(){void this.load();},
 async fetchAll(){const query=this.data.sourceTab==='offline'?'?source=offline':'?source=online';
   const rows=await request<Mistake[]>('/api/mistakes'+query);
   const items=rows.map(m=>({...m,statusLabel:lbl(m.status),skillLabel:m.skill_type?lbl(m.skill_type):'',photo_url:m.photo_url?mediaUrl(m.photo_url):null,photoIsPdf:m.photo_url?attachmentKind(m.photo_url)==='pdf':false}));
   const review=items.filter(m=>m.status!=='cleared');const cleared=items.filter(m=>m.status==='cleared');
   this.setData({items:review,cleared,list:this.data.mode==='review'?review:cleared});},
 load(){return work(this,async()=>this.fetchAll(),true);},
 sourceTab(e:WechatMiniprogram.BaseEvent){const sourceTab=String(e.currentTarget.dataset.source);if(sourceTab===this.data.sourceTab)return;
   const mode=sourceTab==='offline'&&this.data.mode==='history'?'review':this.data.mode;
   this.setData({sourceTab,mode,selected:null,answer:'',result:'',items:[],cleared:[],list:[],history:[],composing:false,error:'',notice:''});
   if(mode==='history')void this.loadHistory();else void this.load();},
 tab(e:WechatMiniprogram.BaseEvent){const mode=String(e.currentTarget.dataset.mode);this.setData({mode,selected:null,answer:'',result:'',composing:false,list:mode==='review'?this.data.items:this.data.cleared});if(mode==='history')void this.loadHistory();},
 loadHistory(){return work(this,async()=>{const rows=await request<Attempt[]>('/api/practice/attempts?limit=50&cleared_mistakes_only=true');const seen=new Set<string>();this.setData({history:rows.filter(row=>{if(seen.has(row.question_no))return false;seen.add(row.question_no);return true;}).map(row=>({...row,skillLabel:lbl(row.skill_type),resultLabel:row.is_correct===null?'待评分':row.is_correct?'答对':'答错'}))});});},
 select(e:WechatMiniprogram.BaseEvent){this.setData({selected:this.data.items.concat(this.data.cleared).find((m:Mistake)=>m.mistake_no===e.currentTarget.dataset.no)||null,answer:'',result:''});},
 answer(e:Event){this.setData({answer:textValue(e)});},choose(e:WechatMiniprogram.BaseEvent){this.setData({answer:e.currentTarget.dataset.key});},
 retryAnswer(){return work(this,async()=>{const m=this.data.selected;if(!m?.question)throw new Error('线下错题没有线上原题，可对照笔记复习');if(!this.data.answer.trim())throw new Error('请先作答');const result=await request<{message:string;answer_key:string;explanation:string}>(`/api/mistakes/${id(m.mistake_no)}/retry`,'POST',{answer:this.data.answer});this.setData({result:[result.message,'参考答案：'+result.answer_key,result.explanation].join('\n')});await this.fetchAll();});},
 status(e:WechatMiniprogram.BaseEvent){return work(this,async()=>{await request(`/api/mistakes/${id(e.currentTarget.dataset.no)}`,'PATCH',{status:e.currentTarget.dataset.status});await this.fetchAll();this.setData({selected:null,notice:e.currentTarget.dataset.status==='cleared'?'已移出错题复习，可在「已移出」中找回':'已恢复复习'});});},
 remove(e:WechatMiniprogram.BaseEvent){return work(this,async()=>{if(!await confirm('删除这条错题','仅删除线下录入的错题，线上题目记录不受影响。'))return;await request(`/api/mistakes/${id(e.currentTarget.dataset.no)}`,'DELETE');await this.fetchAll();this.setData({notice:'线下错题已删除',selected:null});});},
 close(){this.setData({selected:null});},
 compose(){this.setData({composing:true,title:'',note:'',skillIndex:2,photoPath:'',photoPreview:'',photoFile:'',photoName:'',photoIsPdf:false,error:''});},
 cancelCompose(){this.setData({composing:false,title:'',note:'',photoPath:'',photoPreview:'',photoFile:'',photoName:'',photoIsPdf:false});},
 title(e:Event){this.setData({title:textValue(e)});},note(e:Event){this.setData({note:textValue(e)});},skill(e:Event){this.setData({skillIndex:Number(e.detail.value)});},
 /** 线下附件统一上传：拍照、相册、文件夹三种来源都走同一个接口。 */
 upload(filePath:string,size:number,name:string){
   if(this.data.uploading)return;
   if(size>MAX_ATTACHMENT_BYTES){this.setData({error:'附件大小不能超过 10MB'});return;}
   this.setData({uploading:true,error:''});
   wx.uploadFile({url:config.apiBase+'/api/mistakes/offline/photo',filePath,name:'file',header:token()?{Authorization:`Bearer ${token()}`}:{},
     success:r=>{try{const data=JSON.parse(r.data) as {photo_url?:string;detail?:string};if(r.statusCode>=200&&r.statusCode<300&&data.photo_url){const isPdf=attachmentKind(data.photo_url)==='pdf';const file=mediaUrl(data.photo_url);this.setData({photoPath:data.photo_url,photoPreview:isPdf?'':file,photoFile:file,photoName:name,photoIsPdf:isPdf,notice:isPdf?'PDF 附件已上传':'照片已上传'});}else this.setData({error:data.detail||'附件上传失败'});}catch{this.setData({error:'附件上传失败'});}},
     fail:()=>this.setData({error:'附件上传失败，请检查网络'}),
     complete:()=>this.setData({uploading:false})});
 },
 pickMedia(sourceType:'camera'|'album'){
   if(this.data.uploading)return;
   wx.chooseMedia({count:1,mediaType:['image'],sourceType:[sourceType],sizeType:['compressed'],
     success:res=>{const file=res.tempFiles[0];if(!file)return;this.upload(file.tempFilePath,file.size,'拍照上传.jpg');},
     fail:()=>{}});
 },
 photo(){this.pickMedia('camera');},
 album(){this.pickMedia('album');},
 file(){if(this.data.uploading)return;
   wx.chooseMessageFile({count:1,type:'file',
     success:res=>{const picked=res.tempFiles[0];if(!picked)return;if(!ATTACHMENT_EXTENSIONS.test(picked.name)){this.setData({error:'只支持 JPG、PNG、WEBP 图片或 PDF 文档'});return;}this.upload(picked.path,picked.size,picked.name);},
     fail:()=>{}});
 },
 previewAttachment(e:WechatMiniprogram.BaseEvent){const url=String(e.currentTarget.dataset.url||'');if(url)wx.previewImage({urls:[url],current:url});},
 openAttach(e:WechatMiniprogram.BaseEvent){const url=String(e.currentTarget.dataset.url||'');if(!url)return;openAttachment(url).catch(error=>this.setData({error:error instanceof Error?error.message:'附件打开失败'}));},
 saveOffline(){return work(this,async()=>{const title=this.data.title.trim();if(!title)throw new Error('请填写错题标题');await request('/api/mistakes/offline','POST',{title,skill_type:skills[this.data.skillIndex],note:this.data.note.trim()||null,photo_url:this.data.photoPath||null});this.setData({composing:false,title:'',note:'',photoPath:'',photoPreview:'',photoFile:'',photoName:'',photoIsPdf:false,notice:'线下错题已记录'});await this.fetchAll();});},
});
