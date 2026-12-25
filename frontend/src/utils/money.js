export function getCurrencyDigits(currency) {
    return new Intl.NumberFormat('en', {
        style: 'currency',
        currency
    }).resolvedOptions().maximumFractionDigits;
}

export function toMinorUnits(value, currency) {
    const digits = getCurrencyDigits(currency);
    const trimmedValue = value.trim();
    const pattern = digits === 0
        ? /^-?\d+$/
        : new RegExp(`^-?\\d+(?:\\.\\d{1,${digits}})?$`);

    if (!pattern.test(trimmedValue)) {
        throw new Error(`Enter an amount with up to ${digits} decimal places`);
    }

    const isNegative = trimmedValue.startsWith('-');
    const unsignedValue = isNegative ? trimmedValue.slice(1) : trimmedValue;
    const [wholePart, decimalPart = ''] = unsignedValue.split('.');
    const multiplier = 10n ** BigInt(digits);
    const fractionalPart = digits === 0
        ? 0n
        : BigInt(decimalPart.padEnd(digits, '0'));
    const amount = BigInt(wholePart) * multiplier + fractionalPart;
    const signedAmount = isNegative ? -amount : amount;

    if (signedAmount > BigInt(Number.MAX_SAFE_INTEGER)
        || signedAmount < BigInt(Number.MIN_SAFE_INTEGER)) {
        throw new Error('That amount is too large');
    }

    return Number(signedAmount);
}

export function minorUnitsToInput(amountMinor, currency) {
    const digits = getCurrencyDigits(currency);
    const amount = BigInt(amountMinor);
    const isNegative = amount < 0n;
    const unsignedAmount = isNegative ? -amount : amount;
    const divisor = 10n ** BigInt(digits);
    const wholePart = unsignedAmount / divisor;
    const fractionalPart = (unsignedAmount % divisor).toString().padStart(digits, '0');

    return `${isNegative ? '-' : ''}${wholePart}${digits > 0 ? `.${fractionalPart}` : ''}`;
}

export function formatMoney(amountMinor, currency) {
    const digits = getCurrencyDigits(currency);
    const amount = BigInt(amountMinor);
    const isNegative = amount < 0n;
    const unsignedAmount = isNegative ? -amount : amount;
    const divisor = 10n ** BigInt(digits);
    const wholePart = unsignedAmount / divisor;
    const fractionalPart = (unsignedAmount % divisor).toString().padStart(digits, '0');
    const currencyFormatter = new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency,
        minimumFractionDigits: digits,
        maximumFractionDigits: digits
    });
    const numberFormatter = new Intl.NumberFormat('en-IN');
    const parts = currencyFormatter.formatToParts(isNegative ? -1 : 1);

    return parts.map((part) => {
        if (part.type === 'integer') {
            return numberFormatter.format(wholePart);
        }

        if (part.type === 'group') {
            return '';
        }

        if (part.type === 'fraction') {
            return fractionalPart;
        }

        if (part.type === 'minusSign') {
            return isNegative ? part.value : '';
        }

        return part.value;
    }).join('');
}

export function formatDate(date) {
    return new Intl.DateTimeFormat('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC'
    }).format(new Date(date));
}

export function todayForInput() {
    const today = new Date();
    const timezoneOffset = today.getTimezoneOffset() * 60000;
    return new Date(today.getTime() - timezoneOffset).toISOString().slice(0, 10);
}
