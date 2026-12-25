import { useState } from 'react';
import { askGemini } from '../services/assistantService.js';
import { ErrorMessage, inputClass, LoadingMessage, PageHeader, primaryButtonClass } from './ui.jsx';

function formatInlineText(text) {
    return text.split(/(\*\*[^*]+\*\*)/g).map((part, index) => (
        part.startsWith('**') && part.endsWith('**')
            ? <strong key={index}>{part.slice(2, -2)}</strong>
            : part
    ));
}

function formatAssistantReply(text) {
    return text.split(/\r?\n/).map((line, index) => {
        const listItem = line.match(/^\s*(?:[*-]\s+|(\d+)[.)]\s+)(.+)$/);
        const heading = !listItem && line.match(/^\s*#{1,3}\s+(.+)$/);
        const content = listItem ? listItem[2] : heading ? heading[1] : line;

        if (!content.trim()) {
            return null;
        }

        if (listItem) {
            return (
                <div className="flex gap-2" key={index}>
                    <span aria-hidden="true" className="shrink-0">{listItem[1] || '•'}</span>
                    <p>{formatInlineText(content)}</p>
                </div>
            );
        }

        return (
            <p className={heading ? 'font-semibold' : ''} key={index}>
                {formatInlineText(content)}
            </p>
        );
    });
}

function AssistantPage() {
    const [messages, setMessages] = useState([]);
    const [question, setQuestion] = useState('');
    const [isSending, setIsSending] = useState(false);
    const [error, setError] = useState('');

    async function handleSubmit(event) {
        event.preventDefault();
        const userMessage = { role: 'user', text: question.trim() };

        if (!userMessage.text || isSending) {
            return;
        }

        const nextMessages = [...messages.slice(-7), userMessage];
        setMessages((current) => [...current, userMessage]);
        setQuestion('');
        setIsSending(true);
        setError('');

        try {
            const response = await askGemini(nextMessages);
            setMessages((current) => [...current, { role: 'assistant', text: response.reply }]);
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setIsSending(false);
        }
    }

    return (
        <>
            <PageHeader
                title="Gemini assistant"
                description="Ask questions about your accounts and recent transactions."
            />

            <section className="mx-auto max-w-3xl rounded-md border border-line bg-white p-4 sm:p-6">
                <div className="mb-5 rounded-md bg-gray-50 p-3 text-sm leading-6 text-gray-600">
                    The assistant uses a small summary of your PaisaPilot data to answer. It cannot create or change transactions. Do not share passwords, card numbers or banking codes.
                </div>

                <div aria-live="polite" className="grid max-h-[55vh] gap-3 overflow-y-auto">
                    {messages.length === 0 ? (
                        <div className="py-8 text-center">
                            <h2 className="font-semibold text-gray-900">How can I help?</h2>
                            <p className="mt-2 text-sm text-gray-600">Try asking about recent spending or your account balances.</p>
                        </div>
                    ) : messages.map((message, index) => (
                        <article
                            className={`max-w-[90%] whitespace-pre-wrap rounded-md px-3 py-2.5 text-sm leading-6 ${message.role === 'user' ? 'ml-auto bg-teal-50 text-gray-800' : 'bg-gray-100 text-gray-800'}`}
                            key={`${message.role}-${index}`}
                        >
                            <p className="mb-1 text-xs font-semibold text-gray-500">{message.role === 'user' ? 'You' : 'PaisaPilot'}</p>
                            {message.role === 'assistant'
                                ? <div className="space-y-1">{formatAssistantReply(message.text)}</div>
                                : message.text}
                        </article>
                    ))}
                    {isSending && <LoadingMessage>Gemini is thinking...</LoadingMessage>}
                </div>

                <ErrorMessage>{error}</ErrorMessage>
                <form className="mt-4 flex flex-col gap-2 sm:flex-row" onSubmit={handleSubmit}>
                    <label className="sr-only" htmlFor="assistant-question">Ask Gemini a question</label>
                    <textarea
                        className={`${inputClass} min-h-11 resize-y`}
                        id="assistant-question"
                        maxLength={500}
                        onChange={(event) => setQuestion(event.target.value)}
                        placeholder="Ask about your recent activity"
                        required
                        rows={2}
                        value={question}
                    />
                    <button className={`${primaryButtonClass} sm:self-end`} disabled={isSending || !question.trim()} type="submit">
                        {isSending ? 'Sending...' : 'Ask'}
                    </button>
                </form>
            </section>
        </>
    );
}

export default AssistantPage;
