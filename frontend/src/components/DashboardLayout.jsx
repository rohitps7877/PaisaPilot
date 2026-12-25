import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';

const navigation = [
    { to: '/dashboard', label: 'Overview', end: true },
    { to: '/accounts', label: 'Accounts' },
    { to: '/transactions', label: 'Transactions' },
    { to: '/categories', label: 'Categories' },
    { to: '/assistant', label: 'Gemini assistant' },
    { to: '/telegram', label: 'Telegram bot' }
];

function DashboardLayout({ user, onLogout }) {
    const location = useLocation();
    const pageName = navigation.find((item) => item.to === location.pathname)?.label || 'Overview';

    return (
        <main className="min-h-screen bg-canvas text-ink lg:grid lg:grid-cols-[220px_minmax(0,1fr)]">
            <aside className="hidden h-screen flex-col border-r border-line bg-white px-4 py-6 lg:sticky lg:top-0 lg:flex">
                <Brand className="mb-8 px-2" />
                <nav className="grid gap-1" aria-label="Main menu">
                    <Navigation />
                </nav>
                <div className="mt-auto border-t border-gray-100 pt-4">
                    <p className="truncate px-2 text-sm font-medium text-gray-800">{user.name}</p>
                    <p className="truncate px-2 pt-0.5 text-xs text-gray-500">{user.email}</p>
                    <button className="mt-3 w-full rounded-md px-2 py-2 text-left text-sm font-medium text-gray-600 hover:bg-gray-100" type="button" onClick={onLogout}>
                        Sign out
                    </button>
                </div>
            </aside>

            <section className="min-w-0">
                <header className="border-b border-line bg-white px-4 py-3 sm:px-7 lg:px-10">
                    <div className="mx-auto flex max-w-6xl items-center justify-between">
                        <Brand className="lg:hidden" />
                        <h1 className="hidden text-lg font-semibold text-gray-800 lg:block">{pageName}</h1>
                        <div className="flex items-center gap-3">
                            <span className="hidden text-sm text-gray-600 sm:block">{user.name}</span>
                            <button className="rounded-md px-2 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 lg:hidden" type="button" onClick={onLogout}>
                                Sign out
                            </button>
                        </div>
                    </div>
                    <nav className="mx-auto mt-3 flex max-w-6xl gap-1 overflow-x-auto lg:hidden" aria-label="Main menu">
                        <Navigation />
                    </nav>
                </header>

                <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-7 sm:py-8 lg:px-10">
                    <Outlet />
                </div>
            </section>
        </main>
    );
}

function Brand({ className = '' }) {
    return (
        <Link className={`inline-flex items-center gap-2 text-lg font-semibold tracking-tight text-gray-900 ${className}`} to="/dashboard">
            <span className="grid h-8 w-8 place-items-center rounded-md bg-brand text-xs font-bold text-white">PP</span>
            PaisaPilot
        </Link>
    );
}

function Navigation() {
    return navigation.map((item) => (
        <NavLink
            className={({ isActive }) => `shrink-0 rounded-md px-3 py-2 text-sm font-medium transition lg:w-full ${isActive ? 'bg-teal-50 text-brand' : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'}`}
            end={item.end}
            key={item.to}
            to={item.to}
        >
            {item.label}
        </NavLink>
    ));
}

export default DashboardLayout;
