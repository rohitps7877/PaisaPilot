const mongoose = require("mongoose")

const accountSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
        index: true
    },
    name: {
        type: String,
        required: true,
        trim: true,
        maxlength: 60
    },
    institution: {
        type: String,
        trim: true,
        maxlength: 80,
        default: ""
    },
    type: {
        type: String,
        enum: ["bank", "cash", "wallet", "other"],
        required: true
    },
    currency: {
        type: String,
        required: true,
        default: "INR",
        match: /^[A-Z]{3}$/
    },
    openingBalanceMinor: {
        type: Number,
        required: true,
        default: 0,
        validate: {
            validator: Number.isSafeInteger,
            message: "Opening balance must be a safe whole number of minor currency units"
        }
    },
    identifierLast4: {
        type: String,
        default: "",
        validate: {
            validator: (value) => value === "" || /^\d{4}$/.test(value),
            message: "Only the last four digits may be stored"
        }
    },
    archivedAt: {
        type: Date,
        default: null
    }
}, {
    timestamps: true
})

accountSchema.index({ userId: 1, archivedAt: 1, name: 1 })

const Account = mongoose.model("Account", accountSchema)

module.exports = Account
