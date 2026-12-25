import { Link } from 'react-router-dom';

function LandingPage() {
    return (
        <main className="min-h-screen bg-canvas">
            <header className="border-b border-line bg-white">
                <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-4 sm:px-8">
                    <Brand />
                    <nav className="flex items-center gap-4 text-sm sm:gap-6" aria-label="Main navigation">
                        <Link className="font-medium text-gray-600 hover:text-brand" to="/login">Sign in</Link>
                        <Link className="rounded-md bg-brand px-3.5 py-2 font-medium text-white hover:bg-teal-800 sm:px-4" to="/register">
                            Get started
                        </Link>
                    </nav>
                </div>
            </header>

            <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
                <section className="grid items-center gap-10 py-14 sm:py-20 lg:min-h-[510px] lg:grid-cols-2 lg:gap-16">
                    <div className="max-w-xl">
                        <p className="text-sm font-medium text-brand">A simple way to keep track of your money</p>
                        <h1 className="mt-4 text-4xl font-semibold leading-tight tracking-tight text-gray-900 sm:text-5xl">
                            Know what you have and where it goes.
                        </h1>
                        <p className="mt-5 max-w-lg text-base leading-7 text-gray-600">
                            Keep your accounts and everyday transactions together. Add your own information and see it clearly in one place.
                        </p>
                        <div className="mt-7 flex flex-wrap items-center gap-4">
                            <Link className="rounded-md bg-brand px-5 py-3 text-sm font-semibold text-white hover:bg-teal-800" to="/register">
                                Create an account
                            </Link>
                            <Link className="text-sm font-medium text-brand hover:underline" to="/login">
                                I already have an account
                            </Link>
                        </div>
                    </div>

                    <section className="rounded-lg border border-line bg-white p-5 shadow-sm sm:p-7" aria-label="What you can do with PaisaPilot">
                        <h2 className="text-lg font-semibold text-gray-900">Get started in a few steps</h2>
                        <p className="mt-1 text-sm text-gray-600">No bank connection required. Add only what you want to track.</p>
                        <ol className="mt-6 divide-y divide-gray-100">
                            <li className="flex gap-4 py-4 first:pt-0">
                                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-teal-50 text-sm font-semibold text-brand">1</span>
                                <div>
                                    <h3 className="text-sm font-semibold">Add an account</h3>
                                    <p className="mt-1 text-sm leading-5 text-gray-600">Start with cash, a bank account or a wallet.</p>
                                </div>
                            </li>
                            <li className="flex gap-4 py-4">
                                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-teal-50 text-sm font-semibold text-brand">2</span>
                                <div>
                                    <h3 className="text-sm font-semibold">Record what happens</h3>
                                    <p className="mt-1 text-sm leading-5 text-gray-600">Add money in, spending or transfers.</p>
                                </div>
                            </li>
                            <li className="flex gap-4 py-4 last:pb-0">
                                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-teal-50 text-sm font-semibold text-brand">3</span>
                                <div>
                                    <h3 className="text-sm font-semibold">Review your activity</h3>
                                    <p className="mt-1 text-sm leading-5 text-gray-600">Find your accounts and transactions when you need them.</p>
                                </div>
                            </li>
                        </ol>
                    </section>
                </section>

                <section className="border-t border-line py-10 sm:py-12">
                    <h2 className="text-xl font-semibold text-gray-900">Made for everyday use</h2>
                    <div className="mt-5 grid gap-4 sm:grid-cols-3">
                        <Feature title="Easy to follow" description="Use clear labels for money coming in and going out." />
                        <Feature title="Your accounts" description="Keep your own balances in one place." />
                        <Feature title="Your information" description="Only show financial details you have added." />
                    </div>
                </section>

                <footer className="flex flex-col gap-2 border-t border-line py-5 text-sm text-gray-500 sm:flex-row sm:items-center sm:justify-between">
                    <Brand />
                    <span>Personal finance, kept simple.</span>
                </footer>
            </div>
        </main>
    );
}

function Feature({ title, description }) {
    return (
        <article className="rounded-md border border-line bg-white p-4">
            <h3 className="text-sm font-semibold text-gray-900">{title}</h3>
            <p className="mt-1.5 text-sm leading-5 text-gray-600">{description}</p>
        </article>
    );
}

function Brand() {
    return (
        <Link className="inline-flex items-center gap-2 text-lg font-semibold tracking-tight text-gray-900" to="/">
            <span className="grid h-8 w-8 place-items-center rounded-md bg-brand text-xs font-bold text-white">PP</span>
            PaisaPilot
        </Link>
    );
}

export default LandingPage;
