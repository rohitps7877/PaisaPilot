import { useState } from 'react';
import { Link } from 'react-router-dom';
import { login, register } from '../services/authService.js';
import { ErrorMessage, inputClass, labelClass, primaryButtonClass } from './ui.jsx';

function AuthPage({ mode, onAuthenticated }) {
    const isRegistering = mode === 'register';
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [isPasswordVisible, setIsPasswordVisible] = useState(false);
    const [error, setError] = useState('');
    const [errorDetails, setErrorDetails] = useState([]);
    const [isSubmitting, setIsSubmitting] = useState(false);

    async function handleSubmit(event) {
        event.preventDefault();
        setError('');
        setErrorDetails([]);
        setIsSubmitting(true);

        try {
            const user = isRegistering
                ? await register({ name, email, password })
                : await login({ email, password });

            onAuthenticated(user);
        } catch (requestError) {
            setError(requestError.message);
            setErrorDetails(requestError.details || []);
        } finally {
            setIsSubmitting(false);
        }
    }

    return (
        <main className="min-h-screen bg-canvas px-5 py-8 sm:px-8">
            <header className="mx-auto flex max-w-5xl items-center justify-between">
                <Brand />
                <Link className="text-sm font-medium text-gray-600 hover:text-brand" to="/">Back to home</Link>
            </header>

            <section className="mx-auto mt-10 w-full max-w-md rounded-lg border border-line bg-white p-5 shadow-sm sm:mt-14 sm:p-8">
                <h1 className="text-2xl font-semibold tracking-tight text-gray-900">
                    {isRegistering ? 'Create your account' : 'Sign in to PaisaPilot'}
                </h1>
                <p className="mt-2 text-sm leading-6 text-gray-600">
                    {isRegistering
                        ? 'Enter your name, email and a password to get started.'
                        : 'Enter the email address and password you used to register.'}
                </p>

                <form className="mt-6 grid gap-4" onSubmit={handleSubmit}>
                    {isRegistering && (
                        <div>
                            <label className={labelClass} htmlFor="name">Name</label>
                            <input
                                autoComplete="name"
                                className={inputClass}
                                id="name"
                                maxLength={60}
                                minLength={2}
                                onChange={(event) => setName(event.target.value)}
                                placeholder="Your name"
                                required
                                value={name}
                            />
                        </div>
                    )}

                    <div>
                        <label className={labelClass} htmlFor="email">Email address</label>
                        <input
                            autoComplete="email"
                            className={inputClass}
                            id="email"
                            maxLength={254}
                            onChange={(event) => setEmail(event.target.value)}
                            placeholder="you@example.com"
                            required
                            type="email"
                            value={email}
                        />
                    </div>

                    <div>
                        <div className="mb-1.5 flex items-center justify-between">
                            <label className={`${labelClass} mb-0`} htmlFor="password">Password</label>
                            <button
                                aria-controls="password"
                                aria-pressed={isPasswordVisible}
                                className="text-sm font-medium text-brand hover:underline"
                                onClick={() => setIsPasswordVisible(!isPasswordVisible)}
                                type="button"
                            >
                                {isPasswordVisible ? 'Hide' : 'Show'}
                            </button>
                        </div>
                        <input
                            autoComplete={isRegistering ? 'new-password' : 'current-password'}
                            className={inputClass}
                            id="password"
                            maxLength={72}
                            minLength={isRegistering ? 8 : undefined}
                            onChange={(event) => setPassword(event.target.value)}
                            placeholder={isRegistering ? 'At least 8 characters' : 'Your password'}
                            required
                            type={isPasswordVisible ? 'text' : 'password'}
                            value={password}
                        />
                        {isRegistering && <p className="mt-1.5 text-xs text-gray-500">Use at least 8 characters.</p>}
                    </div>

                    <ErrorMessage>
                        {error && (
                            <>
                                <p>{error}</p>
                                {errorDetails.length > 0 && (
                                    <ul className="mt-1 list-inside list-disc">
                                        {errorDetails.map((detail, index) => <li key={`${detail.field}-${index}`}>{detail.message}</li>)}
                                    </ul>
                                )}
                            </>
                        )}
                    </ErrorMessage>

                    <button className={`${primaryButtonClass} mt-1 w-full`} disabled={isSubmitting} type="submit">
                        {isSubmitting ? 'Please wait...' : isRegistering ? 'Create account' : 'Sign in'}
                    </button>
                </form>

                <p className="mt-5 border-t border-gray-100 pt-4 text-center text-sm text-gray-600">
                    {isRegistering ? 'Already have an account?' : 'New to PaisaPilot?'}
                    {' '}
                    <Link className="font-medium text-brand hover:underline" to={isRegistering ? '/login' : '/register'}>
                        {isRegistering ? 'Sign in' : 'Create an account'}
                    </Link>
                </p>
            </section>
        </main>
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

export default AuthPage;
