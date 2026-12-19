import SubjectivePractice from "../components/SubjectivePractice";

export default function SpeakingPage() {
  return (
    <SubjectivePractice
      skill="speaking"
      title="口语练习"
      icon="fa-microphone-lines"
      subtitle="查看话题与作答要点；当前不提供自动评分"
      placeholder="可记录提纲、关键词或自评要点，便于复盘。"
    />
  );
}
