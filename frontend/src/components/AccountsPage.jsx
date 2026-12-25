import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
    archiveAccount,
    createAccount,
    getAccounts,
    updateAccount
} from '../services/financeService.js';
import { formatMoney, minorUnitsToInput, toMinorUnits } from '../utils/money.js';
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
    name: '',
    institution: '',
    type: 'bank',
    currency: 'INR',
    openingBalance: '0',
    identifierLast4: ''
};

function AccountsPage() {
    const [accounts, setAccounts] = useState([]);
    const [form, setForm] = useState(initialForm);
    const [editingAccount, setEditingAccount] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState('');
    const [formError, setFormError] = useState('');

    useEffect(() => {
        loadAccounts();
    }, []);

    async function loadAccounts() {
        try {
            setAccounts(await getAccounts());
            setError('');
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setIsLoading(false);
        }
    }

    function handleChange(event) {
        setForm({ ...form, [event.target.name]: event.target.value });
    }

    function startEditing(account) {
        setEditingAccount(account);
        setForm({
            name: account.name,
            institution: account.institution || '',
            type: account.type,
            currency: account.currency,
            openingBalance: minorUnitsToInput(account.openingBalanceMinor, account.currency),
            identifierLast4: account.identifierLast4 || ''
        });
        setFormError('');
    }

    function clearForm() {
        setEditingAccount(null);
        setForm(initialForm);
        setFormError('');
    }

    async function handleSubmit(event) {
        event.preventDefault();
        setIsSaving(true);
        setFormError('');

        try {
            const details = {
                name: form.name,
                institution: form.institution,
                type: form.type,
                currency: form.currency,
                openingBalanceMinor: toMinorUnits(form.openingBalance, form.currency),
                identifierLast4: form.identifierLast4
            };

            if (editingAccount) {
                await updateAccount(editingAccount._id, details);
            } else {
                await createAccount(details);
            }

            await loadAccounts();
            clearForm();
        } catch (requestError) {
            setFormError(requestError.message);
        } finally {
            setIsSaving(false);
        }
    }

    async function handleArchive(account) {
        if (!window.confirm(`Archive ${account.name}? It will no longer appear in your active accounts.`)) {
            return;
        }

        try {
            await archiveAccount(account._id);
            await loadAccounts();
        } catch (requestError) {
            setError(requestError.message);
        }
    }

    return (
        <>
            <PageHeader
                title="Your accounts"
                description="Add and manage the accounts you use. Balances are shown in each account’s currency."
            />

            <ErrorMessage>{error}</ErrorMessage>
            <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(310px,0.85fr)]">
                <section className="rounded-md border border-line bg-white p-4 sm:p-5">
                    <div className="mb-4 flex items-center justify-between gap-4">
                        <div>
                            <h2 className="font-semibold text-gray-900">Your accounts</h2>
                            <p className="mt-0.5 text-xs text-gray-500">{accounts.length} active {accounts.length === 1 ? 'account' : 'accounts'}</p>
                        </div>
                    </div>

                    {isLoading ? (
                        <LoadingMessage />
                    ) : accounts.length === 0 ? (
                        <EmptyState
                            title="Your first account starts here"
                            description="Add a bank account, cash or a wallet to see your money in one place."
                        />
                    ) : (
                        <div className="grid gap-3 sm:grid-cols-2">
                            {accounts.map((account) => (
                                <article className="rounded-md border border-gray-200 p-4" key={account._id}>
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0">
                                            <h3 className="truncate text-sm font-semibold text-gray-900">{account.name}</h3>
                                            <p className="mt-1 truncate text-xs capitalize text-gray-500">
                                                {account.institution || account.type}
                                                {account.identifierLast4 ? ` · •••• ${account.identifierLast4}` : ''}
                                            </p>
                                        </div>
                                        <span className="shrink-0 text-xs font-medium text-gray-500">{account.currency}</span>
                                    </div>
                                    <p className="mt-5 text-xs text-gray-500">Current balance</p>
                                    <p className="mt-1 text-xl font-semibold text-gray-900">
                                        {formatMoney(account.currentBalanceMinor, account.currency)}
                                    </p>
                                    <div className="mt-4 flex gap-4 border-t border-gray-100 pt-3">
                                        <button className="text-xs font-medium text-brand hover:underline" type="button" onClick={() => startEditing(account)}>
                                            Edit
                                        </button>
                                        <button className="text-xs font-medium text-gray-500 hover:text-red-700" type="button" onClick={() => handleArchive(account)}>
                                            Archive
                                        </button>
                                    </div>
                                </article>
                            ))}
                        </div>
                    )}
                    <p className="mt-4 text-xs leading-5 text-gray-500">
                        Balances are calculated from your opening amount and recorded transactions. They are not connected to your bank.
                    </p>
                </section>

                <section className="rounded-md border border-line bg-white p-4 sm:p-5">
                    <div className="mb-5">
                        <h2 className="font-semibold text-gray-900">{editingAccount ? 'Edit account' : 'Add an account'}</h2>
                        <p className="mt-1 text-sm leading-5 text-gray-600">You can add a bank account, cash or a digital wallet.</p>
                    </div>

                    <form className="grid gap-4" onSubmit={handleSubmit}>
                        <FormField label="Account name" name="name" value={form.name} onChange={handleChange} placeholder="e.g. Everyday account" required maxLength={60} />
                        <FormField label="Bank or provider (optional)" name="institution" value={form.institution} onChange={handleChange} placeholder="e.g. Your bank" maxLength={80} />
                        <div>
                            <label className={labelClass} htmlFor="type">Account type</label>
                            <select className={inputClass} id="type" name="type" value={form.type} onChange={handleChange}>
                                <option value="bank">Bank account</option>
                                <option value="cash">Cash</option>
                                <option value="wallet">Digital wallet</option>
                                <option value="other">Other</option>
                            </select>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className={labelClass} htmlFor="currency">Currency</label>
                                <select className={inputClass} id="currency" name="currency" value={form.currency} onChange={handleChange}>
                                    <option value="INR">INR - Rupee</option>
                                    <option value="USD">USD - US dollar</option>
                                    <option value="EUR">EUR - Euro</option>
                                    <option value="GBP">GBP - Pound</option>
                                    <option value="JPY">JPY - Yen</option>
                                </select>
                            </div>
                            <FormField label="Starting balance" name="openingBalance" value={form.openingBalance} onChange={handleChange} placeholder="0.00" inputMode="decimal" required />
                        </div>
                        <FormField label="Last 4 digits (optional)" name="identifierLast4" value={form.identifierLast4} onChange={handleChange} placeholder="1234" inputMode="numeric" maxLength={4} pattern="[0-9]{4}" title="Enter four digits or leave this field blank" />
                        <ErrorMessage>{formError}</ErrorMessage>
                        <div className="flex flex-wrap gap-2">
                            <button className={primaryButtonClass} type="submit" disabled={isSaving}>
                                {isSaving ? 'Saving...' : editingAccount ? 'Save changes' : 'Add account'}
                            </button>
                            {editingAccount && (
                                <button className="rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50" type="button" onClick={clearForm}>
                                    Cancel
                                </button>
                            )}
                        </div>
                    </form>
                </section>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-sm">
                <div>
                    <p className="font-medium text-gray-700">Ready to record activity?</p>
                    <p className="mt-1 text-xs text-gray-500">Add income, spending or an account transfer.</p>
                </div>
                <Link className="font-medium text-brand hover:underline" to="/transactions">Go to transactions</Link>
            </div>
        </>
    );
}

function FormField({ label, name, value, onChange, ...props }) {
    return (
        <div>
            <label className={labelClass} htmlFor={name}>{label}</label>
            <input className={inputClass} id={name} name={name} value={value} onChange={onChange} {...props} />
        </div>
    );
}

export default AccountsPage;
