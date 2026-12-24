export const zh = {
  app: {
    title: 'LinguaHub',
    subtitle: '英语学习与备考计划',
  },
  nav: {
    home: '首页',
    newPlan: '新建计划',
  },
  exam: {
    CET4: '大学英语四级',
    CET6: '大学英语六级',
    IELTS: '雅思',
  },
  skill: {
    LISTENING: '听力',
    SPEAKING: '口语',
    READING: '阅读',
    WRITING: '写作',
    VOCABULARY: '词汇',
  },
  plan: {
    status: {
      Draft: '草稿',
      Active: '进行中',
      Paused: '已暂停',
      Completed: '已完成',
      Cancelled: '已取消',
    },
    new: {
      title: '创建学习计划',
    },
    edit: {
      title: '修改计划设置',
    },
    detail: {
      title: '计划详情',
    },
    exam: '考试方向',
    examHint: '选择你要备考的考试',
    startLevel: '当前英语起点',
    startLevelHint: '如实填写，便于生成合适的计划',
    targetScore: '目标分数',
    targetScoreHint: '例如四级 500、雅思 6.5',
    weeks: '备考周期（周）',
    weeksHint: '距离考试还有多少周',
    dailyMinutes: '每日学习时长（分钟）',
    submit: '保存计划',
    cancel: '取消',
    editLabel: '修改设置',
    delete: '删除计划',
    deleteConfirm: '删除后不可恢复（练习记录仍会保留），确定删除这个计划吗？',
    deleteConfirmYes: '确定删除',
    deleteCancel: '先不删',
    deleteError: '删除失败，请稍后重试',
    newHint: '可以手动填写，也可以点「语音输入」直接说出考试方向、目标分、每天时长和周期。',
    voiceInput: '语音输入',
    voiceListening: '正在听，请说出计划…',
    voiceHint: '例如：雅思，目标六点五分，每天一小时，八周',
    voiceHeard: '听到',
    voiceUnsupported: '当前浏览器不支持语音输入，请手动填写',
    voiceError: '没听清，请再说一次',
    createdAt: '创建时间',
    planNo: '计划编号',
    overview: '计划概览',
    weekSchedule: '周安排',
    scheduleHint: '可以直接改标题、换技能、挪日期，也能删掉系统安排，或添加自己的学习内容。',
    addContent: '添加学习内容',
    add: '添加',
    saveItem: '保存',
    contentTitle: '学习内容',
    contentTitlePlaceholder: '例如：精听 1 篇六级听力',
    contentDate: '日期',
    skill: '技能',
    editItem: '修改',
    deleteItem: '删除',
    itemDeleteConfirm: '删除这条？',
    confirmDeleteItem: '确认删除',
    itemTitleRequired: '请填写学习内容',
    itemSaveError: '保存失败，请检查日期是否在计划周期内',
    itemAddError: '添加失败，请检查填写内容',
    itemDeleteError: '删除失败，请稍后重试',
    emptySchedule: '这个计划暂时没有安排，可以点「添加学习内容」自己安排，或直接进入练习页开始。',
    back: '返回首页',
    notFound: '未找到该计划',
    loading: '加载中…',
    saveError: '保存失败，请稍后重试',
  },
  home: {
    title: '学习总览',
    examDirection: '考试方向',
    currentPlan: '当前学习计划',
    today: '今日安排',
    skillProgress: '技能进展',
    reviewEntry: '待复习',
    noPlan: '还没有学习计划，先创建一个吧',
    createPlan: '创建计划',
    reviewCount: '待复习词条',
    todayEmpty: '今天暂无安排',
  },
  validation: {
    required: '此项为必填',
    scoreRange: '目标分数需在考试量尺范围内',
    weeksRange: '备考周数需在 1 到 52 之间',
    minutesRange: '每日时长需在 15 到 480 分钟之间',
  },
} as const

export type ZhKey =
  | 'app.title'
  | 'app.subtitle'
  | 'nav.home'
  | 'nav.newPlan'
  | 'exam.CET4'
  | 'exam.CET6'
  | 'exam.IELTS'
  | 'skill.LISTENING'
  | 'skill.SPEAKING'
  | 'skill.READING'
  | 'skill.WRITING'
  | 'skill.VOCABULARY'
  | 'plan.status.Draft'
  | 'plan.status.Active'
  | 'plan.status.Paused'
  | 'plan.status.Completed'
  | 'plan.status.Cancelled'
  | 'plan.new.title'
  | 'plan.edit.title'
  | 'plan.detail.title'
  | 'plan.exam'
  | 'plan.examHint'
  | 'plan.startLevel'
  | 'plan.startLevelHint'
  | 'plan.targetScore'
  | 'plan.targetScoreHint'
  | 'plan.weeks'
  | 'plan.weeksHint'
  | 'plan.dailyMinutes'
  | 'plan.submit'
  | 'plan.cancel'
  | 'plan.editLabel'
  | 'plan.delete'
  | 'plan.deleteConfirm'
  | 'plan.deleteConfirmYes'
  | 'plan.deleteCancel'
  | 'plan.deleteError'
  | 'plan.newHint'
  | 'plan.voiceInput'
  | 'plan.voiceListening'
  | 'plan.voiceHint'
  | 'plan.voiceHeard'
  | 'plan.voiceUnsupported'
  | 'plan.voiceError'
  | 'plan.createdAt'
  | 'plan.planNo'
  | 'plan.overview'
  | 'plan.weekSchedule'
  | 'plan.scheduleHint'
  | 'plan.addContent'
  | 'plan.add'
  | 'plan.saveItem'
  | 'plan.contentTitle'
  | 'plan.contentTitlePlaceholder'
  | 'plan.contentDate'
  | 'plan.skill'
  | 'plan.editItem'
  | 'plan.deleteItem'
  | 'plan.itemDeleteConfirm'
  | 'plan.confirmDeleteItem'
  | 'plan.itemTitleRequired'
  | 'plan.itemSaveError'
  | 'plan.itemAddError'
  | 'plan.itemDeleteError'
  | 'plan.emptySchedule'
  | 'plan.back'
  | 'plan.notFound'
  | 'plan.loading'
  | 'plan.saveError'
  | 'home.title'
  | 'home.examDirection'
  | 'home.currentPlan'
  | 'home.today'
  | 'home.skillProgress'
  | 'home.reviewEntry'
  | 'home.noPlan'
  | 'home.createPlan'
  | 'home.reviewCount'
  | 'home.todayEmpty'
  | 'validation.required'
  | 'validation.scoreRange'
  | 'validation.weeksRange'
  | 'validation.minutesRange'
