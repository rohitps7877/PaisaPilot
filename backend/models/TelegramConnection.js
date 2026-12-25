const mongoose = require("mongoose")

const telegramConnectionSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    telegramUserId: {
        type: String,
        default: null
    },
    chatId: {
        type: String,
        default: null
    },
    linkCodeHash: {
        type: String,
        default: null,
        select: false
    },
    linkCodeExpiresAt: {
        type: Date,
        default: null,
        select: false
    }
}, {
    timestamps: true
})

// Each PaisaPilot user and Telegram user can have only one active link.
telegramConnectionSchema.index({ userId: 1 }, { unique: true })
telegramConnectionSchema.index({ telegramUserId: 1 }, {
    unique: true,
    partialFilterExpression: { telegramUserId: { $type: "string" } }
})
telegramConnectionSchema.index({ linkCodeHash: 1 }, {
    unique: true,
    partialFilterExpression: { linkCodeHash: { $type: "string" } }
})

const TelegramConnection = mongoose.model("TelegramConnection", telegramConnectionSchema)

module.exports = TelegramConnection
