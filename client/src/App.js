import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ProtectedRoute from './components/ProtectedRoute';

// Public Pages
import Home from './pages/Home';
import About from './pages/About';
import Contact from './pages/Contact';
import Pricing from './pages/Pricing';
import Login from './pages/Login';
import Register from './pages/Register';

// Admin Pages
import Dashboard from './pages/Admin/Dashboard.js';
import Members from './pages/Admin/Members.js';
import Trainers from './pages/Admin/Trainer.js';
import Classes from './pages/Admin/Classes.js';
import Plans from './pages/Admin/Plans.js';
import Attendance from './pages/Admin/Attendance.js';

// Member Pages
import MemberDashboard from './pages/member/MemberDashboard';

import './App.css';

function App() {
  return (
    <AuthProvider>
      <Router>
        <div className="App">
          <Navbar />
          <main className="main-content">
            <Routes>
              {/* Public Routes */}
              <Route path="/" element={<Home />} />
              <Route path="/about" element={<About />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="/pricing" element={<Pricing />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />

              {/* Admin Routes */}
              <Route
                path="/admin/dashboard"
                element={
                  <ProtectedRoute requireAdmin={true}>
                    <Dashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/members"
                element={
                  <ProtectedRoute requireAdmin={true}>
                    <Members />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/trainers"
                element={
                  <ProtectedRoute requireAdmin={true}>
                    <Trainers />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/classes"
                element={
                  <ProtectedRoute requireAdmin={true}>
                    <Classes />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/plans"
                element={
                  <ProtectedRoute requireAdmin={true}>
                    <Plans />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/attendance"
                element={
                  <ProtectedRoute requireAdmin={true}>
                    <Attendance />
                  </ProtectedRoute>
                }
              />

              {/* Member Routes */}
              <Route
                path="/member/dashboard"
                element={
                  <ProtectedRoute requireMember={true}>
                    <MemberDashboard />
                  </ProtectedRoute>
                }
              />
            </Routes>
          </main>
          <Footer />
        </div>
      </Router>
    </AuthProvider>
  );
}

export default App;