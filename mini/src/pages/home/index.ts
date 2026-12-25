import {request} from '../../lib/api';
import {identity} from '../../lib/session';
import {initial,enter,work,navigate} from '../../lib/page';
type Overview={currentPlan:{planNo:string;targetScore:number;weeks:number}|null;todayTasks:{id:string;title:string;done:boolean;skill:string}[];reviewCount:number};
const modules=[
  ['逐句精听','听清每一个细节','/pages/practice/index?skill=listening'],
  ['阅读练习','读懂文章的线索','/pages/practice/index?skill=reading'],
  ['写作练习','让表达更有条理','/pages/practice/index?skill=writing'],
  ['AI 口语','开口练习，从现在开始','/pages/speaking/index'],
  ['AI 助手','翻译、语法、随时问一句','/pages/speaking/index?assistant=1'],
  ['情境闯关','记得住，也用得上','/pages/journey/index'],
  ['错题复习','把薄弱点变成进步','/pages/mistakes/index'],
  ['学习资料','好内容，集中找','/pages/resources/index'],
  ['前后测评','看见每一步成长','/pages/assessment/index'],
  ['学习进展','查看分项变化','/pages/progress/index'],
  ['自律排行榜','保持你的学习节奏','/pages/engagement/index'],
  ['外部考试成绩','独立记录真实成绩','/pages/results/index'],
].map(([title,desc,url])=>({title,desc,url}));
Page({
  data:{...initial,name:'',overview:null as Overview|null,modules},
  onShow(){if(enter(this)){this.setData({name:identity()?.display_name||'学习者'});void this.load();}},
  onPullDownRefresh(){void this.load();},
  load(){return work(this,async()=>{this.setData({overview:await request<Overview>('/api/overview')});},true);},
  open(e:WechatMiniprogram.BaseEvent){navigate(e.currentTarget.dataset.url);},
  plans(){navigate('/pages/plans/index');},
});
