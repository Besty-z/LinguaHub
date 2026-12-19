import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { api } from "../api/client";

interface ModuleCard {
  to: string;
  icon: string;
  title: string;
  description: string;
}

const MODULES: ModuleCard[] = [
  {
    to: "/practice/listening",
    icon: "fa-headphones",
    title: "听力精听",
    description: "逐句播放、查看原文、重听并标记问题句",
  },
  {
    to: "/practice/reading",
    icon: "fa-book-open",
    title: "阅读练习",
    description: "短篇阅读客观题，提交后查看答案与解析",
  },
  {
    to: "/practice/writing",
    icon: "fa-pen-nib",
    title: "写作练习",
    description: "按题目与要点作答，提交后进入待评分",
  },
  {
    to: "/practice/speaking",
    icon: "fa-microphone-lines",
    title: "口语练习",
    description: "话题与作答要点，当前不提供自动评分",
  },
  {
    to: "/vocabulary/search",
    icon: "fa-magnifying-glass",
    title: "单词查询",
    description: "查词义与例句，一键收藏到生词本",
  },
  {
    to: "/vocabulary/review",
    icon: "fa-layer-group",
    title: "生词复习",
    description: "按新词 / 复习中 / 已掌握管理收藏",
  },
  {
    to: "/review/mistakes",
    icon: "fa-circle-exclamation",
    title: "错题复习",
    description: "查看解析、重练并移出错题列表",
  },
  {
    to: "/resources",
    icon: "fa-folder-open",
    title: "学习资料",
    description: "按考试、技能筛选，展示来源与使用条件",
  },
  {
    to: "/progress",
    icon: "fa-chart-line",
    title: "学习进展",
    description: "前后测分项变化，四六级与雅思分开统计",
  },
  {
    to: "/exam-results",
    icon: "fa-file-lines",
    title: "外部考试成绩",
    description: "独立记录真实考试成绩，不与软件内测评混算",
  },
];

export default function HomePage() {
  const [name, setName] = useState("学习者");

  useEffect(() => {
    api
      .get<{ display_name: string; learner_no: string }>("/api/me")
      .then((me) => setName(me.display_name))
      .catch(() => {
        // 首页不阻塞，接口异常时保留默认文案
      });
  }, []);

  return (
    <div className="lh-fade-in">
      <section className="lh-card p-4 mb-4">
        <p className="lh-muted small mb-1">学习练习 · 资料 · 测评</p>
        <h1 className="h3 mb-2">你好，{name}</h1>
        <p className="mb-3">
          从听力逐句精听开始，配合阅读、写作、口语与词汇复习，再用前后测检查每个技能的变化。
        </p>
        <div className="d-flex flex-wrap gap-2">
          <Link className="btn btn-primary" to="/practice/listening">
            <i className="fa-solid fa-headphones me-1" aria-hidden="true" />
            开始精听
          </Link>
          <Link className="btn btn-outline-primary" to="/progress">
            <i className="fa-solid fa-chart-line me-1" aria-hidden="true" />
            查看学习进展
          </Link>
        </div>
      </section>

      <h2 className="h5 mb-3">学习模块</h2>
      <div className="row g-3">
        {MODULES.map((item) => (
          <div className="col-12 col-sm-6 col-lg-4" key={item.to}>
            <Link
              to={item.to}
              className="lh-card lh-module-card d-block h-100 p-3 text-decoration-none text-reset"
            >
              <div className="d-flex align-items-start gap-3">
                <span className="lh-icon-box">
                  <i className={`fa-solid ${item.icon}`} aria-hidden="true" />
                </span>
                <span>
                  <strong className="d-block mb-1">{item.title}</strong>
                  <span className="lh-muted small">{item.description}</span>
                </span>
              </div>
            </Link>
          </div>
        ))}
      </div>

      <p className="lh-muted small mt-4 mb-0">
        注：学习总览与学习计划页面由网页负责人接入；本页为学习模块的临时导航入口。
      </p>
    </div>
  );
}
