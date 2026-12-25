const mongoose = require("mongoose")

const transactionSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
        index: true
    },
    type: {
        type: String,
        enum: ["income", "expense", "transfer"],
        required: true
    },
    amountMinor: {
        type: Number,
        required: true,
        min: 1,
        validate: {
            validator: Number.isSafeInteger,
            message: "Amount must be a safe whole number of minor currency units"
        }
    },
    currency: {
        type: String,
        required: true,
        match: /^[A-Z]{3}$/
    },
    date: {
        type: Date,
        required: true,
        index: true
    },
    accountId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Account",
        required: true
    },
    destinationAccountId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Account",
        default: null
    },
    categoryId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Category",
        default: null
    },
    merchant: {
        type: String,
        trim: true,
        maxlength: 100,
        default: ""
    },
    paymentMethod: {
        type: String,
        trim: true,
        maxlength: 60,
        default: ""
    },
    notes: {
        type: String,
        trim: true,
        maxlength: 500,
        default: ""
    },
    idempotencyKey: {
        type: String,
        select: false
    },
    idempotencyHash: {
        type: String,
        select: false
    },
    voidedAt: {
        type: Date,
        default: null
    }
}, {
    timestamps: true,
    toJSON: {
        transform(document, returnedObject) {
            delete returnedObject.idempotencyKey
            delete returnedObject.idempotencyHash
            return returnedObject
        }
    }
})

transactionSchema.index({ userId: 1, date: -1 })
transactionSchema.index({ userId: 1, idempotencyKey: 1 }, {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: "string" } }
})

const Transaction = mongoose.model("Transaction", transactionSchema)

module.exports = Transaction
