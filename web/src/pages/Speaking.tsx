import SubjectivePractice from "../components/SubjectivePractice";
import { Link } from "react-router-dom";

export default function SpeakingPage() {
  return (
    <>
      <Link className="mb-3 inline-flex rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white" to="/practice/speaking/ai">
        开始 AI 口语陪练
      </Link>
    <SubjectivePractice
      skill="speaking"
      title="口语练习"
      icon="fa-microphone-lines"
      subtitle="查看话题与作答要点；当前不提供自动评分"
      placeholder="可记录提纲、关键词或自评要点，便于复盘。"
    />
    </>
  );
}
