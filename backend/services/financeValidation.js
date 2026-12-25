const { z } = require("zod")

const objectIdSchema = z.string().regex(/^[a-fA-F0-9]{24}$/, "Choose a valid item")
const safeMinorAmountSchema = z.number()
    .int()
    .refine(Number.isSafeInteger, "Amount is too large")
const positiveMinorAmountSchema = safeMinorAmountSchema.positive("Amount must be greater than zero")

const currencySchema = z.string()
    .trim()
    .transform((currency) => currency.toUpperCase())
    .pipe(z.string().regex(/^[A-Z]{3}$/, "Enter a valid three-letter currency"))

const accountCreateSchema = z.object({
    name: z.string().trim().min(2).max(60),
    institution: z.string().trim().max(80).optional().default(""),
    type: z.enum(["bank", "cash", "wallet", "other"]),
    currency: currencySchema.optional().default("INR"),
    openingBalanceMinor: safeMinorAmountSchema.optional().default(0),
    identifierLast4: z.string().regex(/^(\d{4})?$/).optional().default("")
})

const accountUpdateSchema = z.object({
    name: z.string().trim().min(2).max(60).optional(),
    institution: z.string().trim().max(80).optional(),
    type: z.enum(["bank", "cash", "wallet", "other"]).optional(),
    currency: currencySchema.optional(),
    openingBalanceMinor: safeMinorAmountSchema.optional(),
    identifierLast4: z.string().regex(/^(\d{4})?$/).optional()
}).refine((account) => Object.keys(account).length > 0, {
    message: "Change at least one account detail"
})

const categoryCreateSchema = z.object({
    name: z.string().trim().min(2).max(40),
    type: z.enum(["income", "expense"])
})

const transactionFields = {
    type: z.enum(["income", "expense", "transfer"]),
    amountMinor: positiveMinorAmountSchema,
    date: z.coerce.date(),
    accountId: objectIdSchema,
    destinationAccountId: objectIdSchema.optional(),
    categoryId: objectIdSchema.optional(),
    merchant: z.string().trim().max(100).optional().default(""),
    paymentMethod: z.string().trim().max(60).optional().default(""),
    notes: z.string().trim().max(500).optional().default("")
}

const transactionCreateSchema = z.object(transactionFields).superRefine((transaction, context) => {
    if (transaction.type === "transfer") {
        if (!transaction.destinationAccountId) {
            context.addIssue({
                code: "custom",
                path: ["destinationAccountId"],
                message: "Choose where the money is going"
            })
        }

        if (transaction.categoryId) {
            context.addIssue({
                code: "custom",
                path: ["categoryId"],
                message: "Transfers do not use an income or expense category"
            })
        }
    } else if (!transaction.categoryId) {
        context.addIssue({
            code: "custom",
            path: ["categoryId"],
            message: "Choose a category"
        })
    }

    if (transaction.destinationAccountId
        && transaction.destinationAccountId.toLowerCase() === transaction.accountId.toLowerCase()) {
        context.addIssue({
            code: "custom",
            path: ["destinationAccountId"],
            message: "Choose a different destination account"
        })
    }
})

const transactionUpdateSchema = z.object({
    amountMinor: positiveMinorAmountSchema.optional(),
    date: z.coerce.date().optional(),
    accountId: objectIdSchema.optional(),
    destinationAccountId: objectIdSchema.optional(),
    categoryId: objectIdSchema.optional(),
    merchant: z.string().trim().max(100).optional(),
    paymentMethod: z.string().trim().max(60).optional(),
    notes: z.string().trim().max(500).optional()
}).refine((transaction) => Object.keys(transaction).length > 0, {
    message: "Change at least one transaction detail"
})

const dateQuerySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine((date) => {
        const parsedDate = new Date(`${date}T00:00:00.000Z`)
        return !Number.isNaN(parsedDate.getTime())
            && parsedDate.toISOString().slice(0, 10) === date
    }, "Enter a valid date")

const transactionQuerySchema = z.object({
    page: z.coerce.number().int().positive().max(100000).default(1),
    limit: z.coerce.number().int().positive().max(50).default(10),
    type: z.enum(["income", "expense", "transfer"]).optional(),
    accountId: objectIdSchema.optional(),
    categoryId: objectIdSchema.optional(),
    from: dateQuerySchema.optional(),
    to: dateQuerySchema.optional(),
    search: z.string().trim().max(100).optional()
}).superRefine((query, context) => {
    if (query.from && query.to && query.from > query.to) {
        context.addIssue({
            code: "custom",
            path: ["to"],
            message: "End date must be on or after start date"
        })
    }
})

module.exports = {
    accountCreateSchema,
    accountUpdateSchema,
    categoryCreateSchema,
    transactionCreateSchema,
    transactionUpdateSchema,
    transactionQuerySchema
}
