import { Navigate, Route, Routes } from "react-router-dom";

import Layout from "./components/Layout";
import AssessmentPage from "./pages/Assessment";
import ExamResultsPage from "./pages/ExamResults";
import HomePage from "./pages/Home";
import ListeningPage from "./pages/Listening";
import MistakesPage from "./pages/Mistakes";
import ProgressPage from "./pages/Progress";
import ReadingPage from "./pages/Reading";
import ResourceDetailPage from "./pages/ResourceDetail";
import ResourcesPage from "./pages/Resources";
import SpeakingPage from "./pages/Speaking";
import VocabularyReviewPage from "./pages/VocabularyReview";
import VocabularySearchPage from "./pages/VocabularySearch";
import WritingPage from "./pages/Writing";

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/practice/listening" element={<ListeningPage />} />
        <Route path="/practice/reading" element={<ReadingPage />} />
        <Route path="/practice/writing" element={<WritingPage />} />
        <Route path="/practice/speaking" element={<SpeakingPage />} />
        <Route path="/vocabulary/search" element={<VocabularySearchPage />} />
        <Route path="/vocabulary/review" element={<VocabularyReviewPage />} />
        <Route path="/review/mistakes" element={<MistakesPage />} />
        <Route path="/resources" element={<ResourcesPage />} />
        <Route path="/resources/:resourceNo" element={<ResourceDetailPage />} />
        <Route path="/assessments/:blueprintNo/:phase" element={<AssessmentPage />} />
        <Route path="/progress" element={<ProgressPage />} />
        <Route path="/exam-results" element={<ExamResultsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
