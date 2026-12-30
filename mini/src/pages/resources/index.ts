import {request,mediaUrl} from '../../lib/api';
import {config} from '../../config';
import {token} from '../../lib/session';
import {exams,skills,skillLabels,lbl} from '../../lib/labels';
import {openAttachment,ATTACHMENT_EXTENSIONS} from '../../lib/attachment';
import {Event,initial,enter,work,id,textValue,query,confirm,navigate} from '../../lib/page';
import {Resource} from '../../types';

interface ResourceView extends Resource{examLabel:string;skillLabel:string;permissionLabel:string;formatLabel:string;metaLabel:string;fileUrl:string;fileLabel:string;isPdf:boolean}
interface CheckOption{value:string;label:string;checked:boolean}
type CheckEvent=WechatMiniprogram.BaseEvent & {detail:{value:string[]}};

const MAX_FILE_BYTES=10*1024*1024;
const joinLabels=(values:string[]|undefined):string=>(values&&values.length?values.map(lbl).join(' · '):'未设置');
// 线下资料的 format 由后端直接写入中文（图片/PDF 文档/文字记录），线上资料才是枚举码
const formatText=(r:Resource):string=>(r.source==='offline'?(r.format||''):lbl(r.format))||'未设置';
const map=(r:Resource):ResourceView=>{const formatLabel=formatText(r);return {...r,examLabel:joinLabels(r.exam_tracks),skillLabel:joinLabels(r.skill_types),permissionLabel:lbl(r.permission_status),formatLabel,metaLabel:[r.level_range||'',formatLabel].filter(Boolean).join(' · '),fileUrl:r.file_url?mediaUrl(r.file_url):'',fileLabel:r.file_kind==='pdf'?'PDF 文档':r.file_kind==='image'?'图片':'',isPdf:r.file_kind==='pdf'};};
const options=(values:string[],selected:string[]):CheckOption[]=>values.map(value=>({value,label:lbl(value),checked:selected.includes(value)}));
const picked=(items:CheckOption[]):string[]=>items.filter(item=>item.checked).map(item=>item.value);

Page({
 data:{...initial,tab:'online',q:'',level:'',skillIndex:0,skillLabels:['全部技能'].concat(skillLabels),resources:[] as ResourceView[],selected:null as ResourceView|null,
   formOpen:false,editingNo:'',title:'',note:'',skillOptions:options(skills,[]),examOptions:options(exams,[]),
   fileUrl:'',fileName:'',fileKind:'',filePreview:'',fileLabel:'',uploading:false},
 onShow(){if(enter(this))void this.load();},onPullDownRefresh(){void this.load();},
 input(e:Event){this.setData({q:textValue(e)});},level(e:Event){this.setData({level:textValue(e)});},
 exam(e:Event){this.setData({examIndex:Number(e.detail.value),selected:null});void this.load();},skill(e:Event){this.setData({skillIndex:Number(e.detail.value),selected:null});void this.load();},
 switchTab(e:WechatMiniprogram.BaseEvent){const tab=String(e.currentTarget.dataset.tab);if(tab===this.data.tab)return;
   this.setData({tab,selected:null,formOpen:false,resources:[],error:'',notice:'',editingNo:'',title:'',note:'',fileUrl:'',fileName:'',fileKind:'',filePreview:'',fileLabel:''});
   void this.load();},
 /** 列表请求本身与 work() 分开：work 内部会把 busy 置真，再嵌套调用 load() 会被直接跳过。 */
 fetchList(){
   const tab=this.data.tab;
   const params=tab==='offline'
     ? query({source:'offline',skill:this.data.skillIndex?skills[this.data.skillIndex-1]:'',q:this.data.q.trim()})
     : query({source:'online',exam_track:exams[this.data.examIndex],skill:this.data.skillIndex?skills[this.data.skillIndex-1]:'',q:this.data.q.trim(),level:this.data.level.trim()});
   return request<Resource[]>('/api/resources?'+params).then(rows=>this.setData({resources:rows.map(map)}));
 },
 load(){return work(this,()=>this.fetchList(),true);},
 select(e:WechatMiniprogram.BaseEvent){return work(this,async()=>{this.setData({selected:map(await request<Resource>(`/api/resources/${id(e.currentTarget.dataset.no)}`)),formOpen:false});});},
 close(){this.setData({selected:null});},
 compose(){this.setData({formOpen:true,editingNo:'',selected:null,title:'',note:'',skillOptions:options(skills,[]),examOptions:options(exams,[]),fileUrl:'',fileName:'',fileKind:'',filePreview:'',fileLabel:'',error:''});},
 edit(e:WechatMiniprogram.BaseEvent){
   const item=this.data.resources.find((r:ResourceView)=>r.resource_no===e.currentTarget.dataset.no);if(!item)return;
   this.setData({formOpen:true,editingNo:item.resource_no,selected:null,title:item.title,note:item.note||'',skillOptions:options(skills,item.skill_types),examOptions:options(exams,item.exam_tracks),fileUrl:item.file_url||'',fileName:item.file_name||'',fileKind:item.file_kind||'',filePreview:item.isPdf?'':item.fileUrl,fileLabel:item.fileLabel,error:''});
 },
 cancelForm(){this.setData({formOpen:false,editingNo:'',title:'',note:'',fileUrl:'',fileName:'',fileKind:'',filePreview:'',fileLabel:''});},
 title(e:Event){this.setData({title:textValue(e)});},note(e:Event){this.setData({note:textValue(e)});},
 skillChange(e:CheckEvent){const values=e.detail.value||[];this.setData({skillOptions:options(skills,values)});},
 examChange(e:CheckEvent){const values=e.detail.value||[];this.setData({examOptions:options(exams,values)});},
 /** 线下资料文件统一上传：拍照、相册、文件夹三种来源都走同一个接口。 */
 upload(filePath:string,size:number,name:string){
   if(this.data.uploading)return;
   if(size>MAX_FILE_BYTES){this.setData({error:'文件大小不能超过 10MB'});return;}
   this.setData({uploading:true,error:''});
   wx.uploadFile({url:config.apiBase+'/api/resources/offline/file',filePath,name:'file',header:token()?{Authorization:`Bearer ${token()}`}:{},
     success:r=>{try{const data=JSON.parse(r.data) as {file_url?:string;file_name?:string;file_kind?:'image'|'pdf';detail?:string};
       if(r.statusCode>=200&&r.statusCode<300&&data.file_url){const isPdf=data.file_kind==='pdf';this.setData({fileUrl:data.file_url,fileName:data.file_name||name,fileKind:data.file_kind||'',filePreview:isPdf?'':mediaUrl(data.file_url),fileLabel:isPdf?'PDF 文档':'图片',notice:'资料文件已上传'});}
       else this.setData({error:data.detail||'文件上传失败'});}catch{this.setData({error:'文件上传失败'});}},
     fail:()=>this.setData({error:'文件上传失败，请检查网络'}),
     complete:()=>this.setData({uploading:false})});
 },
 pickMedia(sourceType:'camera'|'album'){
   if(this.data.uploading)return;
   wx.chooseMedia({count:1,mediaType:['image'],sourceType:[sourceType],sizeType:['compressed'],
     success:res=>{const file=res.tempFiles[0];if(!file)return;this.upload(file.tempFilePath,file.size,'拍照资料.jpg');},
     fail:()=>{}});
 },
 photo(){this.pickMedia('camera');},album(){this.pickMedia('album');},
 file(){if(this.data.uploading)return;
   wx.chooseMessageFile({count:1,type:'file',
     success:res=>{const pickedFile=res.tempFiles[0];if(!pickedFile)return;if(!ATTACHMENT_EXTENSIONS.test(pickedFile.name)){this.setData({error:'只支持 JPG、PNG、WEBP 图片或 PDF 文档'});return;}this.upload(pickedFile.path,pickedFile.size,pickedFile.name);},
     fail:()=>{}});
 },
 save(){return work(this,async()=>{
   const title=this.data.title.trim();if(!title)throw new Error('请填写资料标题');
   const body={title,note:this.data.note.trim()||null,skill_types:picked(this.data.skillOptions),exam_tracks:picked(this.data.examOptions)};
   if(this.data.editingNo){await request(`/api/resources/${id(this.data.editingNo)}`,'PATCH',body);this.setData({notice:'线下资料已更新'});}
   else{if(!this.data.fileUrl)throw new Error('请先上传资料文件');await request('/api/resources/offline','POST',{...body,file_url:this.data.fileUrl,file_name:this.data.fileName||null,file_kind:this.data.fileKind||null});this.setData({notice:'线下资料已保存'});}
   this.setData({formOpen:false,editingNo:'',title:'',note:'',fileUrl:'',fileName:'',fileKind:'',filePreview:'',fileLabel:''});
   await this.fetchList();
 });},
 togglePin(e:WechatMiniprogram.BaseEvent){return work(this,async()=>{const no=String(e.currentTarget.dataset.no);const item=this.data.resources.find((r:ResourceView)=>r.resource_no===no);if(!item)return;await request(`/api/resources/${id(no)}`,'PATCH',{pinned:!item.pinned});this.setData({notice:item.pinned?'已取消置顶':'已置顶'});await this.fetchList();});},
 remove(e:WechatMiniprogram.BaseEvent){return work(this,async()=>{const no=String(e.currentTarget.dataset.no);if(!await confirm('删除这份线下资料','删除后不可恢复，线上资料不受影响。'))return;await request(`/api/resources/${id(no)}`,'DELETE');this.setData({selected:null,notice:'线下资料已删除'});await this.fetchList();});},
 openFile(e:WechatMiniprogram.BaseEvent){
   const url=String(e.currentTarget.dataset.url||'');if(!url)return;
   if(String(e.currentTarget.dataset.kind)==='pdf'){openAttachment(url).catch(error=>this.setData({error:error instanceof Error?error.message:'附件打开失败'}));return;}
   wx.previewImage({urls:[url],current:url});
 },
 source(){const url=this.data.selected?.source_url;if(url && /^https?:\/\//.test(url))wx.setClipboardData({data:url,success:()=>this.setData({notice:'来源链接已复制，请在浏览器中查看。资料的使用仍受原站授权限制。'})});},
 question(e:WechatMiniprogram.BaseEvent){const q=(this.data.selected as Resource|null)?.questions?.find(q=>q.question_no===e.currentTarget.dataset.no);if(q)navigate(`/pages/practice/index?skill=${id(q.skill_type)}&no=${id(q.question_no)}&exam=${id(q.exam_track)}`);},
});
