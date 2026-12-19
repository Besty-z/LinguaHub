import { NavLink, Outlet } from "react-router-dom";

interface NavItem {
  to: string;
  icon: string;
  label: string;
}

/** 本模块负责的页面入口；学习总览与计划页由网页负责人后续接入 */
const NAV_ITEMS: NavItem[] = [
  { to: "/practice/listening", icon: "fa-headphones", label: "听力精听" },
  { to: "/practice/reading", icon: "fa-book-open", label: "阅读练习" },
  { to: "/practice/writing", icon: "fa-pen-nib", label: "写作练习" },
  { to: "/practice/speaking", icon: "fa-microphone-lines", label: "口语练习" },
  { to: "/vocabulary/search", icon: "fa-magnifying-glass", label: "单词查询" },
  { to: "/vocabulary/review", icon: "fa-layer-group", label: "生词复习" },
  { to: "/review/mistakes", icon: "fa-circle-exclamation", label: "错题复习" },
  { to: "/resources", icon: "fa-folder-open", label: "学习资料" },
  { to: "/progress", icon: "fa-chart-line", label: "学习进展" },
  { to: "/exam-results", icon: "fa-file-lines", label: "外部成绩" },
];

export default function Layout() {
  return (
    <div className="min-vh-100 d-flex flex-column">
      <header className="lh-navbar sticky-top">
        <div className="container py-2">
          <div className="d-flex align-items-center gap-3 mb-2">
            <NavLink to="/" className="text-decoration-none d-flex align-items-center gap-2">
              <span className="lh-icon-box">
                <i className="fa-solid fa-graduation-cap" aria-hidden="true" />
              </span>
              <span>
                <strong className="d-block">LinguaHub 学习中心</strong>
                <span className="lh-muted small">练习 · 资料 · 前后测</span>
              </span>
            </NavLink>
            <span className="badge text-bg-light border ms-auto d-none d-md-inline">
              演示数据：自编示例
            </span>
          </div>
          <nav className="lh-nav-scroll" aria-label="学习模块导航">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) => `lh-nav-link ${isActive ? "active" : ""}`}
              >
                <i className={`fa-solid ${item.icon} me-1`} aria-hidden="true" />
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>

      <main className="container py-4 flex-grow-1">
        <div className="alert alert-warning small py-2" role="note">
          <i className="fa-solid fa-circle-info me-1" aria-hidden="true" />
          当前为演示环境：听力音频为合成提示音，题目与解析为自编示例；口语与写作未接入自动评分，
          相关分项显示为「待评分」。
        </div>
        <Outlet />
      </main>

      <footer className="border-top py-3 mt-auto">
        <div className="container lh-muted small d-flex flex-wrap gap-3 justify-content-between">
          <span>LinguaHub · 英语学习练习、资料与测评模块</span>
          <span>
            资料仅登记来源与链接，不复制未授权原文
          </span>
        </div>
      </footer>
    </div>
  );
}
