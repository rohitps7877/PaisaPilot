import { useEffect, useState } from 'react';
import {
    createCategory,
    deleteCategory,
    getCategories
} from '../services/financeService.js';
import {
    EmptyState,
    ErrorMessage,
    inputClass,
    labelClass,
    LoadingMessage,
    PageHeader,
    primaryButtonClass
} from './ui.jsx';

function CategoriesPage() {
    const [categories, setCategories] = useState([]);
    const [name, setName] = useState('');
    const [type, setType] = useState('expense');
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        loadCategories();
    }, []);

    async function loadCategories() {
        try {
            setCategories(await getCategories());
            setError('');
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setIsLoading(false);
        }
    }

    async function handleSubmit(event) {
        event.preventDefault();
        setIsSaving(true);
        setError('');

        try {
            await createCategory({ name, type });
            setName('');
            setCategories(await getCategories());
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setIsSaving(false);
        }
    }

    async function handleDelete(category) {
        try {
            await deleteCategory(category._id);
            setCategories(categories.filter((item) => item._id !== category._id));
            setError('');
        } catch (requestError) {
            setError(requestError.message);
        }
    }

    const expenseCategories = categories.filter((category) => category.type === 'expense');
    const incomeCategories = categories.filter((category) => category.type === 'income');

    return (
        <>
            <PageHeader
                title="Categories"
                description="Use categories to see what your money is spent on or where it comes from."
            />

            <ErrorMessage>{error}</ErrorMessage>
            <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
                <section className="rounded-md border border-line bg-white p-4 sm:p-5">
                    <div className="mb-5">
                        <h2 className="font-semibold text-gray-900">Add a category</h2>
                        <p className="mt-1 text-sm leading-5 text-gray-600">Create a label that works for you.</p>
                    </div>
                    <form className="grid gap-4" onSubmit={handleSubmit}>
                        <div>
                            <label className={labelClass} htmlFor="category-name">Category name</label>
                            <input
                                className={inputClass}
                                id="category-name"
                                maxLength={40}
                                minLength={2}
                                onChange={(event) => setName(event.target.value)}
                                placeholder="e.g. Weekend trips"
                                required
                                value={name}
                            />
                        </div>
                        <div>
                            <label className={labelClass} htmlFor="category-type">Use this for</label>
                            <select className={inputClass} id="category-type" onChange={(event) => setType(event.target.value)} value={type}>
                                <option value="expense">Spending</option>
                                <option value="income">Money coming in</option>
                            </select>
                        </div>
                        <button className={primaryButtonClass} type="submit" disabled={isSaving}>
                            {isSaving ? 'Adding...' : 'Add category'}
                        </button>
                    </form>
                    <p className="mt-4 text-xs leading-5 text-gray-500">Default categories cannot be removed.</p>
                </section>

                <section className="rounded-md border border-line bg-white p-4 sm:p-5">
                    <div className="mb-5 flex items-center justify-between">
                        <div>
                            <h2 className="font-semibold text-gray-900">Your categories</h2>
                            <p className="mt-0.5 text-xs text-gray-500">Use these when recording activity.</p>
                        </div>
                        <span className="text-sm text-gray-500">{categories.length} total</span>
                    </div>
                    {isLoading ? (
                        <LoadingMessage />
                    ) : categories.length === 0 ? (
                        <EmptyState title="No categories yet" description="Your categories will appear here once we can connect to your account." />
                    ) : (
                        <div className="grid gap-6 sm:grid-cols-2">
                            <CategoryGroup title="Money out" categories={expenseCategories} onDelete={handleDelete} />
                            <CategoryGroup title="Money in" categories={incomeCategories} onDelete={handleDelete} />
                        </div>
                    )}
                </section>
            </div>
        </>
    );
}

function CategoryGroup({ title, categories, onDelete }) {
    return (
        <div>
            <h3 className="mb-2 text-sm font-medium text-gray-700">{title}</h3>
            <ul className="divide-y divide-gray-100">
                {categories.map((category) => (
                    <li className="flex items-center justify-between gap-3 py-3 first:pt-2" key={category._id}>
                        <span className="truncate text-sm text-gray-800">{category.name}</span>
                        {category.isDefault ? (
                            <span className="text-xs text-gray-400">Default</span>
                        ) : (
                            <button className="shrink-0 text-xs font-medium text-gray-500 hover:text-red-700" type="button" onClick={() => onDelete(category)}>
                                Remove
                            </button>
                        )}
                    </li>
                ))}
                {categories.length === 0 && <li className="py-4 text-sm text-gray-500">No categories yet.</li>}
            </ul>
        </div>
    );
}

export default CategoriesPage;
