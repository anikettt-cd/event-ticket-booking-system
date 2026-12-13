import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "../features/auth/context/AuthContext";
import LoginPage from "../features/auth/pages/LoginPage";
import RegisterPage from "../features/auth/pages/RegisterPage";
import EventsPage from "../features/events/pages/EventsPage";
import MyBookingsPage from "../features/bookings/pages/MyBookingsPage";
import AdminEventsPage from "../features/admin/pages/AdminEventsPage";

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="text-slate-600">Checking your session...</p>
      </main>
    );
  }

  return user ? <>{children}</> : <Navigate to="/login" replace />;

  function AdminRoute({ children }: { children: React.ReactNode }) {
    const { user } = useAuth();

    if (!user) {
      return <Navigate to="/login" replace />;
    }

    if (user.role !== "admin") {
      return <Navigate to="/events" replace />;
    }

    return <>{children}</>;
  }
}

function App() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="text-slate-600">Loading...</p>
      </main>
    );
  }

  return (
    <Routes>
      <Route
        path="/"
        element={<Navigate to={user ? "/events" : "/login"} replace />}
      />
      <Route
        path="/login"
        element={user ? <Navigate to="/events" replace /> : <LoginPage />}
      />
      <Route
        path="/register"
        element={user ? <Navigate to="/events" replace /> : <RegisterPage />}
      />
      <Route
        path="/events"
        element={
          <ProtectedRoute>
            <EventsPage />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
      <Route
        path="/bookings"
        element={
          <ProtectedRoute>
            <MyBookingsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/events"
        element={
          <AdminRoute>
            <AdminEventsPage />
          </AdminRoute>
        }
      />
    </Routes>
  );
}

export default App;
