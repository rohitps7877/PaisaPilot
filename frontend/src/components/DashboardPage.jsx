import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getAccounts, getTransactions } from '../services/financeService.js';
import { formatDate, formatMoney } from '../utils/money.js';
import { EmptyState, ErrorMessage, LoadingMessage, PageHeader, primaryButtonClass } from './ui.jsx';

function DashboardPage({ user }) {
    const [accounts, setAccounts] = useState([]);
    const [transactions, setTransactions] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        async function loadOverview() {
            try {
                const [accountList, transactionResult] = await Promise.all([
                    getAccounts(),
                    getTransactions({ limit: 5 })
                ]);
                setAccounts(accountList);
                setTransactions(transactionResult.transactions);
            } catch (requestError) {
                setError(requestError.message);
            } finally {
                setIsLoading(false);
            }
        }

        loadOverview();
    }, []);

    return (
        <>
            <PageHeader
                title={`Welcome${user?.name ? `, ${user.name.split(' ')[0]}` : ''}`}
                description="Here are your accounts and latest transactions."
            >
                <Link className={primaryButtonClass} to="/transactions">Add transaction</Link>
            </PageHeader>

            <ErrorMessage>{error}</ErrorMessage>
            {isLoading ? (
                <LoadingMessage />
            ) : (
                <div className="grid items-start gap-5 xl:grid-cols-2">
                    <section className="rounded-md border border-line bg-white">
                        <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3.5">
                            <div>
                                <h2 className="font-semibold text-gray-900">Accounts</h2>
                                <p className="mt-0.5 text-xs text-gray-500">{accounts.length} active {accounts.length === 1 ? 'account' : 'accounts'}</p>
                            </div>
                            <Link className="text-sm font-medium text-brand hover:underline" to="/accounts">Manage</Link>
                        </div>
                        {accounts.length === 0 ? (
                            <div className="p-4">
                                <EmptyState
                                    title="Add your first account"
                                    description="Add a bank account, cash or a wallet to see your balance here."
                                >
                                    <Link className="text-sm font-medium text-brand hover:underline" to="/accounts">Set up an account</Link>
                                </EmptyState>
                            </div>
                        ) : (
                            <div className="divide-y divide-gray-100 px-4">
                                {accounts.slice(0, 5).map((account) => (
                                    <div className="flex items-center justify-between gap-3 py-3.5" key={account._id}>
                                        <div className="min-w-0">
                                            <p className="truncate text-sm font-medium text-gray-800">{account.name}</p>
                                            <p className="mt-0.5 text-xs capitalize text-gray-500">{account.institution || account.type}</p>
                                        </div>
                                        <p className="shrink-0 text-sm font-semibold text-gray-900">{formatMoney(account.currentBalanceMinor, account.currency)}</p>
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>

                    <section className="rounded-md border border-line bg-white">
                        <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3.5">
                            <div>
                                <h2 className="font-semibold text-gray-900">Recent transactions</h2>
                                <p className="mt-0.5 text-xs text-gray-500">Your latest activity</p>
                            </div>
                            <Link className="text-sm font-medium text-brand hover:underline" to="/transactions">View all</Link>
                        </div>
                        {transactions.length === 0 ? (
                            <div className="p-4">
                                <EmptyState
                                    title="No transactions yet"
                                    description="When you add a transaction, it will appear here."
                                />
                            </div>
                        ) : (
                            <div className="divide-y divide-gray-100 px-4">
                                {transactions.map((transaction) => (
                                    <TransactionRow key={transaction._id} transaction={transaction} />
                                ))}
                            </div>
                        )}
                    </section>
                </div>
            )}
        </>
    );
}

function TransactionRow({ transaction }) {
    const amountPrefix = transaction.type === 'income' ? '+' : transaction.type === 'expense' ? '−' : '';
    const transactionName = transaction.merchant
        || transaction.categoryId?.name
        || (transaction.type === 'transfer' ? 'Transfer' : transaction.type === 'income' ? 'Money received' : 'Spending');

    return (
        <div className="flex items-center justify-between gap-3 py-3.5">
            <div className="min-w-0">
                <p className="truncate text-sm font-medium text-gray-800">{transactionName}</p>
                <p className="mt-0.5 text-xs text-gray-500">{formatDate(transaction.date)} · {transaction.accountId?.name || 'Account'}</p>
            </div>
            <p className="shrink-0 text-sm font-semibold text-gray-900">
                {amountPrefix}{formatMoney(transaction.amountMinor, transaction.currency)}
            </p>
        </div>
    );
}

export default DashboardPage;
