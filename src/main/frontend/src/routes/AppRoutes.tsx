import { Navigate, Route, Routes } from 'react-router'
import ProtectedRoute from '../components/ProtectedRoute'
import AreaPage from '../pages/AreaPage'
import DivisionPage from '../pages/DivisionPage'
import FieldReadingPage from '../pages/FieldReadingPage'
import FieldReadingReviewPage from '../pages/FieldReadingReviewPage'
import LoginPage from '../pages/LoginPage'
import ManagerFieldReadingPage from '../pages/ManagerFieldReadingPage'
import MonthlyUploadPage from '../pages/MonthlyUploadPage'
import MonthlyMeterDataPage from '../pages/MonthlyMeterDataPage'
import MonthlyDuplicateReviewPage from '../pages/MonthlyDuplicateReviewPage'
import MonthlyFinalizePage from '../pages/MonthlyFinalizePage'
import RegisterPage from '../pages/RegisterPage'
import ZonePage from '../pages/ZonePage'
import { useAuthStore } from '../store/authStore'

function AppRoutes() {
  const accessToken = useAuthStore((state) => state.accessToken)

  return (
    <Routes>
      <Route path="/login" element={accessToken ? <Navigate to="/divisions" replace /> : <LoginPage />} />
      <Route path="/register" element={accessToken ? <Navigate to="/divisions" replace /> : <RegisterPage />} />
      <Route path="/divisions" element={<ProtectedRoute><DivisionPage /></ProtectedRoute>} />
      <Route path="/areas" element={<ProtectedRoute><AreaPage /></ProtectedRoute>} />
      <Route path="/zones" element={<ProtectedRoute><ZonePage /></ProtectedRoute>} />
      <Route path="/monthly-uploads" element={<ProtectedRoute><MonthlyUploadPage /></ProtectedRoute>} />
      <Route path="/monthly-uploads/:uploadId/review" element={<ProtectedRoute><MonthlyDuplicateReviewPage /></ProtectedRoute>} />
      <Route path="/monthly-uploads/:uploadId/finalize" element={<ProtectedRoute><MonthlyFinalizePage /></ProtectedRoute>} />
      <Route path="/monthly-data" element={<ProtectedRoute><MonthlyMeterDataPage /></ProtectedRoute>} />
      <Route path="/field-readings" element={<ProtectedRoute><FieldReadingPage /></ProtectedRoute>} />
      <Route path="/field-readings/:id" element={<ProtectedRoute><FieldReadingReviewPage /></ProtectedRoute>} />
      <Route path="/manager/field-readings" element={<ProtectedRoute><ManagerFieldReadingPage /></ProtectedRoute>} />
      <Route path="/" element={<Navigate to={accessToken ? '/divisions' : '/login'} replace />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default AppRoutes
