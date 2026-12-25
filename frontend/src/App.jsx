import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import AccountsPage from './components/AccountsPage.jsx';
import AssistantPage from './components/AssistantPage.jsx';
import AuthPage from './components/AuthPage.jsx';
import CategoriesPage from './components/CategoriesPage.jsx';
import DashboardLayout from './components/DashboardLayout.jsx';
import DashboardPage from './components/DashboardPage.jsx';
import LandingPage from './components/LandingPage.jsx';
import TransactionsPage from './components/TransactionsPage.jsx';
import TelegramPage from './components/TelegramPage.jsx';
import { getCurrentUser, logout } from './services/authService.js';

function App() {
    const [user, setUser] = useState(null);
    const [isCheckingSession, setIsCheckingSession] = useState(true);
    const [sessionError, setSessionError] = useState('');

    useEffect(() => {
        getCurrentUser()
            .then(setUser)
            .catch((error) => {
                if (error.status !== 401) {
                    setSessionError('PaisaPilot is unavailable right now. Please refresh and try again.');
                }
            })
            .finally(() => setIsCheckingSession(false));
    }, []);

    async function handleLogout() {
        try {
            await logout();
            setUser(null);
        } catch {
            setSessionError('Unable to sign out. Please try again.');
        }
    }

    function handleAuthenticatedUser(authenticatedUser) {
        setSessionError('');
        setUser(authenticatedUser);
    }

    return (
        <BrowserRouter>
            {sessionError && (
                <div className="fixed left-1/2 top-3 z-50 w-[min(92%,500px)] -translate-x-1/2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-center text-sm text-red-800 shadow-sm" role="status">
                    {sessionError}
                </div>
            )}
            <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route
                    path="/login"
                    element={(
                        <AuthRoute
                            mode="login"
                            user={user}
                            isCheckingSession={isCheckingSession}
                            onAuthenticated={handleAuthenticatedUser}
                        />
                    )}
                />
                <Route
                    path="/register"
                    element={(
                        <AuthRoute
                            mode="register"
                            user={user}
                            isCheckingSession={isCheckingSession}
                            onAuthenticated={handleAuthenticatedUser}
                        />
                    )}
                />
                <Route element={<ProtectedRoute user={user} isCheckingSession={isCheckingSession} />}>
                    <Route element={<DashboardLayout user={user} onLogout={handleLogout} />}>
                        <Route path="/dashboard" element={<DashboardPage user={user} />} />
                        <Route path="/accounts" element={<AccountsPage />} />
                        <Route path="/categories" element={<CategoriesPage />} />
                        <Route path="/transactions" element={<TransactionsPage />} />
                        <Route path="/assistant" element={<AssistantPage />} />
                        <Route path="/telegram" element={<TelegramPage />} />
                    </Route>
                </Route>
                <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
        </BrowserRouter>
    );
}

function AuthRoute({ mode, user, isCheckingSession, onAuthenticated }) {
    if (isCheckingSession) {
        return <LoadingPage />;
    }

    if (user) {
        return <Navigate to="/dashboard" replace />;
    }

    return <AuthPage mode={mode} onAuthenticated={onAuthenticated} />;
}

function ProtectedRoute({ user, isCheckingSession }) {
    if (isCheckingSession) {
        return <LoadingPage />;
    }

    if (!user) {
        return <Navigate to="/login" replace />;
    }

    return <Outlet />;
}

function LoadingPage() {
    return (
        <main className="grid min-h-screen place-items-center px-5 text-sm font-medium text-muted">
            Checking your account...
        </main>
    );
}

export default App;
