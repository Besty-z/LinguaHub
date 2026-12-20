import SubjectivePractice from "../components/SubjectivePractice";
import { Link } from "react-router-dom";
import { Mic } from "lucide-react";

export default function SpeakingPage() {
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
        <Link
          to="/practice/speaking/ai"
          aria-label="进入口语陪练，用话筒说话"
          className="inline-flex items-center gap-2 rounded-full bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
        >
          <Mic className="h-4 w-4" />
          话筒说话
        </Link>
        <p className="mb-0 text-sm text-emerald-900">
          点话筒进入口语陪练：点「话筒说话」直接开口，识别出的英文会填入输入框，确认后发送；也可以直接打字。
        </p>
      </div>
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
