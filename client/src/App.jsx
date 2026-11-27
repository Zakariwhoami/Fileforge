import './App.css'

import { BrowserRouter, Routes, Route } from 'react-router-dom'

import { AuthProvider } from './context/AuthContext'
import ProtectedRoute from './components/ProtectedRoute'

import Home from './pages/Home'
import Login from './pages/Login'
import Register from './pages/Register'
import Dashboard from './pages/Dashboard'
import "./App.css"
import ForgotPassword from './pages/ForgotPassword'
import Tool from './pages/Tool'
import Pricing from './pages/Pricing'
import Admin from './pages/Admin'
import BillingCallback from './pages/BillingCallback'
import AuthAction from './pages/AuthAction'
import { Terms, Privacy } from './pages/Legal'
import Account from './pages/Account'

function App() {
  return (
    
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/auth/action" element={<AuthAction />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/account" element={<Account />} />
          <Route path="/billing/callback" element={<BillingCallback />} />

          <Route path="/admin" element={<Admin />} />

          <Route path="/tools/:toolId" element={<Tool />} />
          
          <Route path="/pricing" element={<Pricing />} />
          
          <Route path="/" element={<Dashboard />} />

          <Route path="/forgot-password" element={<ForgotPassword />} />

          <Route path="/login" element={<Login />} />

          <Route path="/register" element={<Register />} />

          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />

        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
