import SubjectivePractice from "../components/SubjectivePractice";

export default function WritingPage() {
  return (
    <SubjectivePractice
      skill="writing"
      title="写作练习"
      icon="fa-pen-nib"
      subtitle="按题目与作答要点起草；提交后进入待评分记录"
      placeholder="在此起草作文，提交后会保存为待评分记录。"
      historyHref="/review/mistakes/history?skill=writing"
    />
  );
}
