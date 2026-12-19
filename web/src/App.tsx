import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import HomePage from './pages/HomePage'
import PlanDetailPage from './pages/PlanDetailPage'
import PlanEditPage from './pages/PlanEditPage'
import PlanNewPage from './pages/PlanNewPage'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/plans/new" element={<PlanNewPage />} />
        <Route path="/plans/:planNo" element={<PlanDetailPage />} />
        <Route path="/plans/:planNo/edit" element={<PlanEditPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
