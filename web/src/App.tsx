import { Navigate, Route, Routes } from 'react-router-dom'

import Layout from './components/Layout'

// 我们负责（TASK-EL-001）：学习总览与计划
import HomePage from './pages/HomePage'
import PlanDetailPage from './pages/PlanDetailPage'
import PlanEditPage from './pages/PlanEditPage'
import PlanNewPage from './pages/PlanNewPage'

// 队友负责（TASK-EL-003）：学习模块
import AssessmentPage from './pages/Assessment'
import ExamResultsPage from './pages/ExamResults'
import ListeningPage from './pages/Listening'
import MistakesPage from './pages/Mistakes'
import ProgressPage from './pages/Progress'
import ReadingPage from './pages/Reading'
import ResourceDetailPage from './pages/ResourceDetail'
import ResourcesPage from './pages/Resources'
import SpeakingPage from './pages/Speaking'
import VocabularyReviewPage from './pages/VocabularyReview'
import VocabularySearchPage from './pages/VocabularySearch'
import WritingPage from './pages/Writing'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<HomePage />} />

        {/* 计划流程 */}
        <Route path="/plans/new" element={<PlanNewPage />} />
        <Route path="/plans/:planNo" element={<PlanDetailPage />} />
        <Route path="/plans/:planNo/edit" element={<PlanEditPage />} />

        {/* 学习模块 */}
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
  )
}
