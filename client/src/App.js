import React, { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './context/AuthContext';
import { ConfirmProvider } from './components/ConfirmProvider';
import ErrorBoundary from './components/ErrorBoundary';
import { LoadingState } from './components/StateViews';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ProtectedRoute from './components/ProtectedRoute';

// Public pages (loaded straight away)
import Home from './pages/Home';
import About from './pages/About';
import Contact from './pages/Contact';
import Pricing from './pages/Pricing';
import Login from './pages/Login';
import Register from './pages/Register';
import NotFound from './pages/NotFound';
import './App.css';

// Admin + member pages are loaded on demand (code splitting):
// a visitor on the home page never downloads the admin code.
const Dashboard = lazy(() => import('./pages/Admin/Dashboard.js'));
const Members = lazy(() => import('./pages/Admin/Members.js'));
const Trainers = lazy(() => import('./pages/Admin/Trainer.js'));
const Classes = lazy(() => import('./pages/Admin/Classes.js'));
const Plans = lazy(() => import('./pages/Admin/Plans.js'));
const Attendance = lazy(() => import('./pages/Admin/Attendance.js'));
const Messages = lazy(() => import('./pages/Admin/Messages.js'));
const MemberDashboard = lazy(() => import('./pages/member/MemberDashboard'));

const admin = (page) => <ProtectedRoute requireAdmin>{page}</ProtectedRoute>;

function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <ConfirmProvider>
          <Router>
            <Toaster position="top-right" toastOptions={{ duration: 4000 }} />
            <div className="App">
              <Navbar />
              <main className="main-content">
                <Suspense fallback={<LoadingState />}>
                  <Routes>
                    {/* Public */}
                    <Route path="/" element={<Home />} />
                    <Route path="/about" element={<About />} />
                    <Route path="/contact" element={<Contact />} />
                    <Route path="/pricing" element={<Pricing />} />
                    <Route path="/login" element={<Login />} />
                    <Route path="/register" element={<Register />} />

                    {/* Admin */}
                    <Route path="/admin/dashboard" element={admin(<Dashboard />)} />
                    <Route path="/admin/members" element={admin(<Members />)} />
                    <Route path="/admin/trainers" element={admin(<Trainers />)} />
                    <Route path="/admin/classes" element={admin(<Classes />)} />
                    <Route path="/admin/plans" element={admin(<Plans />)} />
                    <Route path="/admin/attendance" element={admin(<Attendance />)} />
                    <Route path="/admin/messages" element={admin(<Messages />)} />

                    {/* Member */}
                    <Route
                      path="/member/dashboard"
                      element={
                        <ProtectedRoute requireMember>
                          <MemberDashboard />
                        </ProtectedRoute>
                      }
                    />

                    {/* Anything else */}
                    <Route path="*" element={<NotFound />} />
                  </Routes>
                </Suspense>
              </main>
              <Footer />
            </div>
          </Router>
        </ConfirmProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}

export default App;
