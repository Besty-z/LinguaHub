import {request} from '../../lib/api';
import {identity} from '../../lib/session';
import {initial,enter,work,navigate,confirm,prompt,id} from '../../lib/page';
interface TaskItem{id:string;title:string;skill:string;done:boolean;status?:string;skipReason?:string|null;achieved?:boolean;completionSource?:string|null;detail?:string;minutes?:number;completion?:string;reason?:string;actionLabel?:string;focus?:string;questionNo?:string|null;scheduledDate?:string|null}
interface Overview{currentPlan:{planNo:string;targetScore:number;weeks:number;exam?:string}|null;todayTasks:TaskItem[];overdueTasks?:TaskItem[];nextTask?:TaskItem|null;reviewHint?:string|null;reviewCount:number}
interface Engagement{current_streak:number;checked_in_today:boolean;total_days:number;points:number}
interface BoardEntry{rank:number;display_name:string;current_streak:number;points:number;is_me:boolean}
interface Board{entries:BoardEntry[];my_rank:number;notice:string}
const modules=[
  ['逐句精听','听清每一个细节','/pages/practice/index?skill=listening'],
  ['阅读练习','读懂文章的线索','/pages/practice/index?skill=reading'],
  ['写作练习','让表达更有条理','/pages/practice/index?skill=writing'],
  ['AI 口语','开口练习，从现在开始','/pages/speaking/index'],
  ['AI 助手','翻译、语法、随时问一句','/pages/assistant/index'],
  ['情境闯关','记得住，也用得上','/pages/journey/index'],
  ['错题复习','把薄弱点变成进步','/pages/mistakes/index'],
  ['学习资料','好内容，集中找','/pages/resources/index'],
  ['前后测评','看见每一步成长','/pages/assessment/index'],
  ['学习进展','查看分项变化','/pages/progress/index'],
  ['自律排行榜','保持你的学习节奏','/pages/engagement/index'],
  ['外部考试成绩','独立记录真实成绩','/pages/results/index'],
].map(([title,desc,url])=>({title,desc,url}));
const statusLabel=(item:TaskItem):string=>{
  if(item.status==='skipped')return '已跳过';
  if(item.done)return item.achieved===false?'已完成·未达标':'已完成';
  return '去学习';
};
// 按打开页面的时间问候：5–8 点早上好，8–11 点上午好，11–14 点中午好，14–19 点下午好，其余晚上好
const greeting=(now=new Date()):string=>{
  const hour=now.getHours();
  if(hour>=5&&hour<8)return '早上好';
  if(hour>=8&&hour<11)return '上午好';
  if(hour>=11&&hour<14)return '中午好';
  if(hour>=14&&hour<19)return '下午好';
  return '晚上好';
};
Page({
  data:{...initial,name:'',greeting:'你好',overview:null as Overview|null,engagement:null as Engagement|null,board:null as Board|null,top:[] as BoardEntry[],modules,todayTasks:[] as (TaskItem&{statusText:string})[],overdueTasks:[] as (TaskItem&{statusText:string})[]},
  onShow(){if(enter(this)){this.setData({name:identity()?.display_name||'学习者',greeting:greeting()});void this.load();}},
  onPullDownRefresh(){void this.load();},
  load(){return work(this,async()=>{const [overview,engagement,board]=await Promise.all([request<Overview>('/api/overview'),request<Engagement>('/api/engagement'),request<Board>('/api/engagement/leaderboard?limit=20')]);this.setData({overview,engagement,board,top:board.entries.slice(0,3),todayTasks:(overview.todayTasks||[]).map(item=>({...item,statusText:statusLabel(item)})),overdueTasks:(overview.overdueTasks||[]).map(item=>({...item,statusText:statusLabel(item)}))});},true);},
  checkIn(){return work(this,async()=>{if(this.data.engagement?.checked_in_today)return;const engagement=await request<Engagement>('/api/engagement/check-in','POST',{minutes:30});this.setData({engagement,notice:`打卡成功，已连续学习 ${engagement.current_streak} 天`});});},
  pathFor(skill:string,questionNo?:string|null){const plan=this.data.overview?.currentPlan;const lower=(skill||'').toLowerCase();if(lower==='vocabulary')return '/pages/vocabulary/index';if(lower==='speaking')return '/pages/speaking/index';return `/pages/practice/index?skill=${id(lower)}${questionNo?`&no=${id(questionNo)}`:''}${plan?.exam?`&exam=${id(plan.exam)}`:''}`;},
  startNext(){const task=this.data.overview?.nextTask;if(!task)return navigate('/pages/plans/index');navigate(this.pathFor(task.skill,task.questionNo));},
  learn(e:WechatMiniprogram.BaseEvent){navigate(this.pathFor(String(e.currentTarget.dataset.skill||''),e.currentTarget.dataset.question?String(e.currentTarget.dataset.question):null));},
  complete(e:WechatMiniprogram.BaseEvent){return work(this,async()=>{const planNo=this.data.overview?.currentPlan?.planNo;const no=String(e.currentTarget.dataset.no||'');if(!planNo||!no)return;await request(`/api/plans/${id(planNo)}/activities/${id(no)}`,'PATCH',{status:'completed'});this.setData({notice:'已标记完成，学习记录已更新'});await this.load();});},
  async trimToday(){
    const planNo=this.data.overview?.currentPlan?.planNo;
    if(!planNo)return;
    const minutes=await prompt('今天只有几分钟？','输入今天可用的分钟数，其余顺延','10');
    if(minutes===null)return;
    const value=Number(minutes.trim()||'10');
    return work(this,async()=>{
      if(!Number.isInteger(value)||value<5||value>600)throw new Error('请输入 5–600 分钟');
      const summary=await request<{kept:number;postponed:number;skipped:number}>(`/api/plans/${id(planNo)}/trim-today`,'POST',{minutes:value});
      this.setData({notice:`已保留 ${summary.kept} 项，顺延 ${summary.postponed} 项${summary.skipped?`，跳过 ${summary.skipped} 项`:''}`});
      await this.load();
    });
  },
  plans(){navigate('/pages/plans/index');},
  boardPage(){navigate('/pages/engagement/index');},
  open(e:WechatMiniprogram.BaseEvent){if(e.currentTarget.dataset.url)navigate(String(e.currentTarget.dataset.url));},
});
