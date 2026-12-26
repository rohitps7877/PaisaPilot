import { useState } from 'react';
import { createTelegramLinkCode } from '../services/telegramService.js';
import { ErrorMessage, primaryButtonClass } from './ui.jsx';

function TelegramPage() {
    const [linkCode, setLinkCode] = useState(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');
    const [botUsername, setBotUsername] = useState('');

    async function handleGenerateCode() {
        setIsLoading(true);
        setError('');

        try {
            const result = await createTelegramLinkCode();
            setLinkCode(result);
            setBotUsername(result.botUsername || '');
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setIsLoading(false);
        }
    }

    return (
        <section className="mx-auto max-w-2xl rounded-md border border-line bg-white p-5 sm:p-7">
            <p className="text-sm font-medium text-gray-500">Telegram integration</p>
            <h1 className="mt-1 text-2xl font-semibold text-gray-900">Connect your bot</h1>
            <p className="mt-2 text-sm leading-6 text-gray-600">
                Create a short-lived link code, then send it to your PaisaPilot bot in a private Telegram chat.
            </p>

            <div className="mt-5">
                <button className={primaryButtonClass} disabled={isLoading} onClick={handleGenerateCode} type="button">
                    {isLoading ? 'Creating code...' : 'Generate link code'}
                </button>
            </div>

            <ErrorMessage>{error}</ErrorMessage>
            {linkCode && (
                <div className="mt-4 rounded-md border border-teal-200 bg-teal-50 p-4">
                    <p className="text-sm font-medium text-gray-800">Your one-time link code</p>
                    <p className="mt-2 break-all font-mono text-xl font-semibold tracking-wider text-gray-900">{linkCode.code}</p>
                    <p className="mt-2 text-xs text-gray-600">Expires at {new Date(linkCode.expiresAt).toLocaleTimeString()}.</p>
                    {botUsername && (
                        <a className="mt-3 inline-block text-sm font-medium text-brand hover:underline" href={`https://t.me/${botUsername.replace(/^@/, '')}`} rel="noreferrer" target="_blank">
                            Open @{botUsername.replace(/^@/, '')} in Telegram
                        </a>
                    )}
                    <p className="mt-2 text-sm text-gray-700">Send this message to your bot: <code className="rounded bg-white px-1.5 py-0.5">/link {linkCode.code}</code></p>
                </div>
            )}

            <div className="mt-6 border-t border-gray-100 pt-5">
                <h2 className="font-semibold text-gray-900">Available commands</h2>
                <ul className="mt-2 grid gap-2 text-sm leading-6 text-gray-600">
                    <li><code>/balance</code>, <code>/accounts</code>, or <code>/total</code> — show each active account and totals by currency</li>
                    <li><code>/summary</code>, <code>/summary year 2025</code>, or <code>/summary month 2025-12</code> — show period totals; add <code>expense</code> or <code>income</code> after <code>/summary</code> to filter</li>
                    <li><code>/transactions</code> or <code>/recent</code> — show your 10 latest transactions</li>
                    <li><code>/categories</code> — list your income and expense categories</li>
                    <li><code>/transfer 50 | Cash | Saving account | Note</code> — transfer between two same-currency accounts</li>
                    <li><code>/add expense 120 | Food | Main account | Shop | Note</code> — save an expense; use <code>income</code> instead to record income</li>
                    <li><code>/ask your question</code> — ask Gemini about your finances</li>
                </ul>
                <p className="mt-3 text-sm leading-6 text-gray-600">
                    You can also message the bot normally: <code>Add expense 20 rupees in Food from Cash</code>, <code>Add money 0.50 rupee in Saving account from Mohit</code>, <code>Transfer 50 rupees from Cash to Saving account</code>, or ask <code>How much did I spend this year?</code>. The money shortcut records income in <code>Other</code>; the text after <code>from</code> is saved as its source.
                </p>
                <p className="mt-3 text-xs leading-5 text-gray-500">Account and category names must match PaisaPilot. Balance totals combine accounts in the same currency only; currencies are not converted or added together. Transfers must use two different accounts with the same currency.</p>
                <p className="mt-3 text-xs leading-5 text-gray-500">Telegram must be configured on the backend and the webhook must be reachable over HTTPS. The bot only responds to the linked private chat.</p>
            </div>
        </section>
    );
}

export default TelegramPage;
