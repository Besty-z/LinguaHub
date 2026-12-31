import {request} from '../../lib/api';
import {identity,logout,saveIdentity} from '../../lib/session';
import {initial,enter,work,navigate,confirm} from '../../lib/page';

const AVATAR_EMOJI_KEY='englishlearn:avatar';
const AVATAR_IMAGE_KEY='englishlearn:avatarImage';
const AVATAR_OPTIONS=['🐻','🐱','🐶','🐰','🦊','🐼','🦉','🐨','🐯','🐸','🦄','🐧'];

/** 保存选中的图片到小程序本地文件，返回可长期使用的路径。 */
const saveAvatarFile=(tempFilePath:string)=>new Promise<string>((resolve,reject)=>{
  wx.getFileSystemManager().saveFile({
    tempFilePath,
    success:(res)=>resolve(res.savedFilePath),
    fail:()=>reject(new Error('头像保存失败，请重试')),
  });
});

Page({
 data:{...initial,name:'',learnerNo:'',avatarEmoji:'👤',avatarImage:'',avatarOpen:false,avatarOptions:AVATAR_OPTIONS},
 onShow(){
   if(enter(this)){
     const me=identity();
     this.setData({
       name:me?.display_name,
       learnerNo:me?.learner_no,
       avatarEmoji:wx.getStorageSync(AVATAR_EMOJI_KEY)||'👤',
       avatarImage:wx.getStorageSync(AVATAR_IMAGE_KEY)||'',
     });
   }
 },
 retry(){this.setData({error:''});},
 /** 昵称保存在服务端，网页端与小程序共用同一个名字。 */
 editName(){
   wx.showModal({
     title:'设置昵称',
     editable:true,
     placeholderText:'请输入昵称，最多 20 个字',
     content:this.data.name||'',
     success:(res)=>{
       if(!res.confirm)return;
       const value=String(res.content||'').trim();
       if(!value)return this.setData({notice:'昵称不能为空'});
       if(value.length>20)return this.setData({notice:'昵称最多 20 个字'});
       void this.saveName(value);
     },
   });
 },
 saveName(name:string){return work(this,async()=>{
   const updated=await request<{learner_no:string;display_name:string}>('/api/me','PATCH',{display_name:name});
   const me=identity();
   if(me)saveIdentity({...me,display_name:updated.display_name});
   this.setData({name:updated.display_name,notice:'昵称已更新'});
 });},
 avatarMenu(){void wx.showActionSheet({itemList:['选择预设头像','拍照上传','从相册选择'],success:(res)=>{if(res.tapIndex===0)this.setData({avatarOpen:true});else if(res.tapIndex===1)void this.pickPhoto();else if(res.tapIndex===2)void this.pickAlbum();}});},
 closeAvatar(){this.setData({avatarOpen:false});},
 pickEmoji(e:WechatMiniprogram.BaseEvent){
   const emoji=String(e.currentTarget.dataset.emoji||'');
   if(!emoji)return;
   this.removeSavedImage();
   wx.setStorageSync(AVATAR_EMOJI_KEY,emoji);
   wx.setStorageSync(AVATAR_IMAGE_KEY,'');
   this.setData({avatarEmoji:emoji,avatarImage:'',avatarOpen:false,notice:'头像已更新'});
 },
 pickPhoto(){return work(this,async()=>{if(await this.ensurePermission('camera'))await this.chooseImage(['camera']);});},
 pickAlbum(){return work(this,async()=>{if(await this.ensurePermission('album'))await this.chooseImage(['album']);});},
 /** 选图前先征得用户同意；相机权限被拒过时引导到设置页开启，避免用户以为功能坏了。 */
 ensurePermission(kind:'camera'|'album'){
   return new Promise<boolean>((resolve)=>{
     const isCamera=kind==='camera';
     wx.showModal({
       title:isCamera?'需要使用相机':'需要访问相册',
       content:isCamera?'拍摄一张照片作为你的头像，照片只保存在本机，不会上传到服务器。':'从相册选择一张照片作为你的头像，照片只保存在本机，不会上传到服务器。',
       confirmText:'允许',
       cancelText:'暂不',
       success:(res)=>{
         if(!res.confirm)return resolve(false);
         if(!isCamera)return resolve(true);
         wx.getSetting({
           success:(setting)=>{
             const granted=setting.authSetting['scope.camera'];
             if(granted===true)return resolve(true);
             if(granted===false)return this.openPermissionSetting(resolve);
             wx.authorize({
               scope:'scope.camera',
               success:()=>resolve(true),
               fail:()=>{
                 wx.showModal({title:'未获得相机权限',content:'你暂时无法使用相机拍照。可以改用相册选择，或在设置页重新开启相机权限。',confirmText:'去设置',cancelText:'用相册',success:(again)=>{if(again.confirm)this.openPermissionSetting(resolve);else resolve(false);}});
               },
             });
           },
           fail:()=>resolve(false),
         });
       },
       fail:()=>resolve(false),
     });
   });
 },
 openPermissionSetting(resolve:(value:boolean)=>void){
   wx.showModal({
     title:'相机权限未开启',
     content:'需要在小程序设置页打开「摄像头」权限后，才能拍照上传头像。',
     confirmText:'去设置',
     success:(res)=>{
       if(!res.confirm)return resolve(false);
       wx.openSetting({success:(result)=>resolve(result.authSetting['scope.camera']===true),fail:()=>resolve(false)});
     },
     fail:()=>resolve(false),
   });
 },
 chooseImage(sourceType:('camera'|'album')[]){
   return new Promise<void>((resolve,reject)=>{
     wx.chooseMedia({
       count:1,
       mediaType:['image'],
       sourceType,
       sizeType:['compressed'],
       success:(res)=>{
         const temp=res.tempFiles[0]?.tempFilePath;
         if(!temp)return reject(new Error('没有选择图片'));
         saveAvatarFile(temp)
           .then((savedFilePath)=>{
             this.removeSavedImage();
             wx.setStorageSync(AVATAR_IMAGE_KEY,savedFilePath);
             this.setData({avatarImage:savedFilePath,avatarOpen:false,notice:'头像已更新'});
             resolve();
           })
           .catch(reject);
       },
       fail:(err)=>{
         const message=String(err.errMsg||'');
         if(message.indexOf('cancel')>=0)return reject(new Error('已取消选择'));
         if(message.indexOf('auth')>=0||message.indexOf('deny')>=0)return reject(new Error('未获得相机或相册权限，可在小程序设置页开启后重试'));
         reject(new Error('读取图片失败，请重试'));
       },
     });
   });
 },
 /** 换头像时清掉上一次保存的临时文件，避免占用小程序本地空间。 */
 removeSavedImage(){
   const previous=wx.getStorageSync(AVATAR_IMAGE_KEY);
   if(previous)wx.getFileSystemManager().removeSavedFile({filePath:previous,fail:()=>{}});
 },
 bind(){return work(this,async()=>{
   if(!await confirm('绑定当前微信','绑定到当前学习账号后，可使用微信快捷登录。不会创建新的学习账号。'))return;
   const code=await new Promise<string>((resolve,reject)=>wx.login({success:r=>r.code?resolve(r.code):reject(new Error('微信凭证获取失败')),fail:()=>reject(new Error('微信授权失败'))}));
   const result=await request<{message:string}>('/api/auth/wechat/bind','POST',{code});this.setData({notice:result.message});
 });},
 toggleTheme(){const theme=this.data.theme==='dark'?'light':'dark';wx.setStorageSync('englishlearn:theme',theme);this.setData({theme});},
 open(e:WechatMiniprogram.BaseEvent){navigate(e.currentTarget.dataset.url);},
 privacy(){void wx.showModal({title:'隐私与学习数据',content:'账号与学习记录保存在本项目服务端，仅用于本人学习。AI 对话与确认后的转写文字会保存为学习历史；录音经同意发送至服务端及 DeepSeek 临时识别，不入库。模型评分仅为学习参考，不评价发音、不替代考试成绩。如需删除数据，请联系系统运营者。',showCancel:false});},
 async signout(){if(await confirm('退出登录','退出后需要重新登录，服务端学习记录不会删除。')){logout();wx.reLaunch({url:'/pages/auth/index'});}},
});
