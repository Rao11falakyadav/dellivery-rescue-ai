import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { OperationsLayout } from './layouts/OperationsLayout'
import { CustomerLayout } from './layouts/CustomerLayout'
import { DashboardOverviewPage } from './pages/operations/DashboardOverviewPage'
import { ShipmentsPage } from './pages/operations/ShipmentsPage'
import { ShipmentDetailPage } from './pages/operations/ShipmentDetailPage'
import { ConversationsMonitorPage } from './pages/operations/ConversationsMonitorPage'
import { EscalationsPage } from './pages/operations/EscalationsPage'
import { AgentActivityPage } from './pages/operations/AgentActivityPage'
import { AnalyticsPage } from './pages/operations/AnalyticsPage'
import { CustomerChatPage } from './pages/customer/CustomerChatPage'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/ops" replace />} />

        <Route path="/ops" element={<OperationsLayout />}>
          <Route index element={<DashboardOverviewPage />} />
          <Route path="shipments" element={<ShipmentsPage />} />
          <Route path="shipments/:awb" element={<ShipmentDetailPage />} />
          <Route path="conversations" element={<ConversationsMonitorPage />} />
          <Route path="escalations" element={<EscalationsPage />} />
          <Route path="agent-activity" element={<AgentActivityPage />} />
          <Route path="analytics" element={<AnalyticsPage />} />
        </Route>

        <Route path="/chat" element={<CustomerLayout />}>
          <Route index element={<CustomerChatPage />} />
          <Route path=":conversationId" element={<CustomerChatPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/ops" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
