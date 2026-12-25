export const inputClass = 'w-full rounded-md border border-gray-300 bg-white px-3 py-2.5 text-sm text-ink placeholder:text-gray-400 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15';
export const labelClass = 'mb-1.5 block text-sm font-medium text-gray-700';
export const primaryButtonClass = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-brand px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:cursor-wait disabled:opacity-60';

export function PageHeader({ eyebrow, title, description, children }) {
    return (
        <div className="mb-6 flex flex-col gap-3 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
            <div>
                {eyebrow && <p className="text-xs font-medium text-gray-500">{eyebrow}</p>}
                <h1 className="mt-1 text-2xl font-semibold text-ink sm:text-3xl">{title}</h1>
                {description && <p className="mt-1.5 max-w-2xl text-sm leading-6 text-gray-600">{description}</p>}
            </div>
            {children}
        </div>
    );
}

export function ErrorMessage({ children }) {
    if (!children) {
        return null;
    }

    return (
        <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-sm leading-5 text-red-800" role="alert">
            {children}
        </div>
    );
}

export function EmptyState({ title, description, children }) {
    return (
        <div className="rounded-md border border-dashed border-gray-300 bg-gray-50 px-5 py-8 text-center">
            <h3 className="text-base font-semibold text-ink">{title}</h3>
            <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-gray-600">{description}</p>
            {children && <div className="mt-4">{children}</div>}
        </div>
    );
}

export function LoadingMessage({ children = 'Loading your information...' }) {
    return (
        <div className="rounded-md border border-line bg-paper px-4 py-8 text-center text-sm text-gray-600" role="status">
            {children}
        </div>
    );
}
