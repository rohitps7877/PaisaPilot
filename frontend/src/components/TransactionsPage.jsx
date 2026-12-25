import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
    createTransaction,
    getAccounts,
    getCategories,
    getTransactions
} from '../services/financeService.js';
import { formatDate, formatMoney, todayForInput, toMinorUnits } from '../utils/money.js';
import {
    EmptyState,
    ErrorMessage,
    inputClass,
    labelClass,
    LoadingMessage,
    PageHeader,
    primaryButtonClass
} from './ui.jsx';

const initialForm = {
    type: 'expense',
    amount: '',
    date: todayForInput(),
    accountId: '',
    destinationAccountId: '',
    categoryId: '',
    merchant: '',
    paymentMethod: '',
    notes: ''
};

function TransactionsPage() {
    const [searchParams, setSearchParams] = useSearchParams();
    const [accounts, setAccounts] = useState([]);
    const [categories, setCategories] = useState([]);
    const [transactions, setTransactions] = useState([]);
    const [form, setForm] = useState(initialForm);
    const [filterType, setFilterType] = useState(searchParams.get('type') || '');
    const [filterCategoryId, setFilterCategoryId] = useState(searchParams.get('categoryId') || '');
    const [filterAccountId, setFilterAccountId] = useState(searchParams.get('accountId') || '');
    const [search, setSearch] = useState('');
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState('');
    const [formError, setFormError] = useState('');

    useEffect(() => {
        loadPage();
    }, []);

    async function loadPage() {
        try {
            const [accountList, categoryList, transactionResult] = await Promise.all([
                getAccounts(),
                getCategories(),
                getTransactions({
                    limit: 20,
                    type: filterType,
                    categoryId: filterCategoryId,
                    accountId: filterAccountId
                })
            ]);
            setAccounts(accountList);
            setCategories(categoryList);
            setTransactions(transactionResult.transactions);
            setForm((current) => ({
                ...current,
                accountId: current.accountId || accountList[0]?._id || '',
                categoryId: current.categoryId || categoryList.find((category) => category.type === current.type)?._id || ''
            }));
            setError('');
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setIsLoading(false);
        }
    }

    function handleChange(event) {
        const { name, value } = event.target;

        if (name === 'type') {
            setForm({
                ...form,
                type: value,
                categoryId: value === 'transfer' ? '' : categories.find((category) => category.type === value)?._id || ''
            });
            return;
        }

        if (name === 'accountId') {
            setForm({
                ...form,
                accountId: value,
                destinationAccountId: value === form.destinationAccountId ? '' : form.destinationAccountId
            });
            return;
        }

        setForm({ ...form, [name]: value });
    }

    async function handleSubmit(event) {
        event.preventDefault();
        setIsSaving(true);
        setFormError('');

        try {
            const sourceAccount = accounts.find((account) => account._id === form.accountId);
            if (!sourceAccount) {
                throw new Error('Choose an account first');
            }

            const details = {
                type: form.type,
                amountMinor: toMinorUnits(form.amount, sourceAccount.currency),
                date: form.date,
                accountId: form.accountId,
                merchant: form.merchant,
                paymentMethod: form.paymentMethod,
                notes: form.notes
            };

            if (form.type === 'transfer') {
                details.destinationAccountId = form.destinationAccountId;
            } else {
                details.categoryId = form.categoryId;
            }

            await createTransaction(details);
            setForm({
                ...initialForm,
                date: todayForInput(),
                accountId: sourceAccount._id,
                categoryId: categories.find((category) => category.type === 'expense')?._id || ''
            });
            const result = await getTransactions({
                limit: 20,
                type: filterType,
                categoryId: filterCategoryId,
                accountId: filterAccountId,
                search
            });
            setTransactions(result.transactions);
            setError('');
        } catch (requestError) {
            setFormError(requestError.message);
        } finally {
            setIsSaving(false);
        }
    }

    async function applyFilters(event) {
        event.preventDefault();
        setIsLoading(true);

        try {
            const result = await getTransactions({
                limit: 20,
                type: filterType,
                categoryId: filterCategoryId,
                accountId: filterAccountId,
                search
            });
            setTransactions(result.transactions);
            setSearchParams({
                ...(filterType ? { type: filterType } : {}),
                ...(filterCategoryId ? { categoryId: filterCategoryId } : {}),
                ...(filterAccountId ? { accountId: filterAccountId } : {})
            });
            setError('');
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setIsLoading(false);
        }
    }

    async function clearFilters() {
        setFilterType('');
        setFilterCategoryId('');
        setFilterAccountId('');
        setSearch('');
        setSearchParams({});
        setIsLoading(true);

        try {
            const result = await getTransactions({ limit: 20 });
            setTransactions(result.transactions);
            setError('');
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setIsLoading(false);
        }
    }

    const sourceAccount = accounts.find((account) => account._id === form.accountId);
    const destinationOptions = accounts.filter((account) => (
        account._id !== form.accountId && account.currency === sourceAccount?.currency
    ));
    const matchingCategories = categories.filter((category) => category.type === form.type);

    return (
        <>
            <PageHeader
                title="Transactions"
                description="Record money you receive, spend or move between accounts."
            />

            <ErrorMessage>{error}</ErrorMessage>
            <div className="grid items-start gap-6 xl:grid-cols-[minmax(310px,0.8fr)_minmax(0,1.2fr)]">
                <section className="rounded-md border border-line bg-white p-4 sm:p-5">
                    <div className="mb-5">
                        <h2 className="font-semibold text-gray-900">Add a transaction</h2>
                        <p className="mt-1 text-sm text-gray-600">Enter the basic details below.</p>
                    </div>

                    {accounts.length === 0 && !isLoading ? (
                        <EmptyState
                            title="Add an account first"
                            description="Transactions need an account to update. Add a bank account, cash or a wallet to continue."
                        >
                            <Link className={primaryButtonClass} to="/accounts">Set up an account</Link>
                        </EmptyState>
                    ) : (
                        <form className="grid gap-4" onSubmit={handleSubmit}>
                            <div>
                                <label className={labelClass} htmlFor="transaction-type">What happened?</label>
                                <select className={inputClass} id="transaction-type" name="type" onChange={handleChange} value={form.type}>
                                    <option value="expense">I spent money</option>
                                    <option value="income">I received money</option>
                                    <option value="transfer">I moved money between accounts</option>
                                </select>
                            </div>
                            <div className="grid grid-cols-[1fr_0.75fr] gap-3">
                                <div>
                                    <label className={labelClass} htmlFor="amount">Amount ({sourceAccount?.currency || 'INR'})</label>
                                    <input
                                        className={inputClass}
                                        id="amount"
                                        inputMode="decimal"
                                        name="amount"
                                        onChange={handleChange}
                                        placeholder="0.00"
                                        required
                                        value={form.amount}
                                    />
                                </div>
                                <div>
                                    <label className={labelClass} htmlFor="date">Date</label>
                                    <input className={inputClass} id="date" name="date" onChange={handleChange} required type="date" value={form.date} />
                                </div>
                            </div>
                            <div>
                                <label className={labelClass} htmlFor="accountId">{form.type === 'income' ? 'Where did it go?' : form.type === 'transfer' ? 'Move from' : 'Which account?'}</label>
                                <select className={inputClass} id="accountId" name="accountId" onChange={handleChange} required value={form.accountId}>
                                    <option value="">Choose an account</option>
                                    {accounts.map((account) => (
                                        <option key={account._id} value={account._id}>{account.name} ({account.currency})</option>
                                    ))}
                                </select>
                            </div>
                            {form.type === 'transfer' ? (
                                <div>
                                    <label className={labelClass} htmlFor="destinationAccountId">Move to</label>
                                    <select
                                        className={inputClass}
                                        id="destinationAccountId"
                                        name="destinationAccountId"
                                        onChange={handleChange}
                                        required
                                        value={form.destinationAccountId}
                                    >
                                        <option value="">Choose a destination</option>
                                        {destinationOptions.map((account) => (
                                            <option key={account._id} value={account._id}>{account.name}</option>
                                        ))}
                                    </select>
                                    <p className="mt-1.5 text-xs leading-5 text-gray-500">Choose an account in the same currency. Transfers are not counted as spending.</p>
                                </div>
                            ) : (
                                <div>
                                    <label className={labelClass} htmlFor="categoryId">Category</label>
                                    <select className={inputClass} id="categoryId" name="categoryId" onChange={handleChange} required value={form.categoryId}>
                                        <option value="">Choose a category</option>
                                        {matchingCategories.map((category) => (
                                            <option key={category._id} value={category._id}>{category.name}</option>
                                        ))}
                                    </select>
                                </div>
                            )}
                            <div>
                                <label className={labelClass} htmlFor="merchant">{form.type === 'income' ? 'From (optional)' : 'Name or place (optional)'}</label>
                                <input className={inputClass} id="merchant" maxLength={100} name="merchant" onChange={handleChange} placeholder="e.g. Grocery store" value={form.merchant} />
                            </div>
                            {form.type !== 'transfer' && (
                                <div>
                                    <label className={labelClass} htmlFor="paymentMethod">Payment method (optional)</label>
                                    <input className={inputClass} id="paymentMethod" maxLength={60} name="paymentMethod" onChange={handleChange} placeholder="e.g. Google Pay, PhonePe, cash" value={form.paymentMethod} />
                                </div>
                            )}
                            <div>
                                <label className={labelClass} htmlFor="notes">Note (optional)</label>
                                <textarea className={`${inputClass} min-h-20 resize-y`} id="notes" maxLength={500} name="notes" onChange={handleChange} placeholder="Add a detail to remember" value={form.notes} />
                            </div>
                            <ErrorMessage>{formError}</ErrorMessage>
                            <button className={primaryButtonClass} type="submit" disabled={isSaving || isLoading || accounts.length === 0}>
                                {isSaving ? 'Saving...' : 'Save transaction'}
                            </button>
                        </form>
                    )}
                </section>

                <section className="min-w-0 rounded-md border border-line bg-white p-4 sm:p-5">
                    <div className="mb-5">
                        <h2 className="font-semibold text-gray-900">Your transactions</h2>
                        <p className="mt-1 text-sm text-gray-600">Search or filter your saved activity.</p>
                    </div>

                    <form className="mb-4 grid gap-2 sm:grid-cols-[1fr_130px_160px_160px_auto_auto]" onSubmit={applyFilters}>
                        <input
                            aria-label="Search transactions"
                            className={inputClass}
                            maxLength={100}
                            onChange={(event) => setSearch(event.target.value)}
                            placeholder="Search a name or note"
                            value={search}
                        />
                        <select aria-label="Filter by transaction type" className={inputClass} onChange={(event) => setFilterType(event.target.value)} value={filterType}>
                            <option value="">All activity</option>
                            <option value="expense">Spending</option>
                            <option value="income">Money in</option>
                            <option value="transfer">Transfers</option>
                        </select>
                        <select aria-label="Filter by category" className={inputClass} onChange={(event) => setFilterCategoryId(event.target.value)} value={filterCategoryId}>
                            <option value="">All categories</option>
                            {categories.map((category) => (
                                <option key={category._id} value={category._id}>{category.name}</option>
                            ))}
                        </select>
                        <select aria-label="Filter by account" className={inputClass} onChange={(event) => setFilterAccountId(event.target.value)} value={filterAccountId}>
                            <option value="">All accounts</option>
                            {accounts.map((account) => (
                                <option key={account._id} value={account._id}>{account.name}</option>
                            ))}
                        </select>
                        <button className="rounded-md border border-gray-300 px-3 py-2 text-sm font-medium hover:bg-gray-50" type="submit">Filter</button>
                        <button className="rounded-md px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100" onClick={clearFilters} type="button">Clear</button>
                    </form>

                    {isLoading ? (
                        <LoadingMessage />
                    ) : transactions.length === 0 ? (
                        <EmptyState title="Nothing to show yet" description="Your saved activity will appear here. Try another filter or record a transaction." />
                    ) : (
                        <div className="divide-y divide-line">
                            {transactions.map((transaction) => (
                                <TransactionRow key={transaction._id} transaction={transaction} />
                            ))}
                        </div>
                    )}
                    <p className="mt-4 text-xs leading-5 text-gray-500">
                        Saved transactions stay in your history. Transfers between your accounts do not count as income or spending.
                    </p>
                </section>
            </div>
        </>
    );
}

function TransactionRow({ transaction }) {
    const isIncome = transaction.type === 'income';
    const isTransfer = transaction.type === 'transfer';
    const name = transaction.merchant || transaction.categoryId?.name || (isTransfer ? 'Transfer' : isIncome ? 'Money in' : 'Spending');

    return (
        <article className="flex items-start justify-between gap-3 border-b border-gray-100 py-4 last:border-0">
            <div className="min-w-0">
                <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-gray-900">{name}</span>
                    <span className="mt-1 block text-xs text-gray-500">
                        {formatDate(transaction.date)}
                        {' · '}
                        {isTransfer
                            ? `${transaction.accountId?.name || 'Account'} to ${transaction.destinationAccountId?.name || 'Account'}`
                            : `${transaction.categoryId?.name || 'No category'} · ${isIncome ? 'Into' : 'Paid from'} ${transaction.accountId?.name || 'Account'}`}
                    </span>
                    {transaction.paymentMethod && (
                        <span className="mt-1 block truncate text-xs text-gray-500">
                            {isIncome ? 'Received via' : 'Paid using'} {transaction.paymentMethod}
                        </span>
                    )}
                    {transaction.notes && <span className="mt-1 block truncate text-xs text-gray-500">{transaction.notes}</span>}
                </span>
            </div>
            <div className="shrink-0 text-right">
                <span className={`block text-sm font-semibold ${isIncome ? 'text-emerald-700' : 'text-gray-900'}`}>
                    {isIncome ? '+' : isTransfer ? '' : '−'}{formatMoney(transaction.amountMinor, transaction.currency)}
                </span>
            </div>
        </article>
    );
}

export default TransactionsPage;
