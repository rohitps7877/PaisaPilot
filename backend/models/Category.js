const mongoose = require("mongoose")

const categorySchema = new mongoose.Schema({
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
        maxlength: 40
    },
    type: {
        type: String,
        enum: ["income", "expense"],
        required: true
    },
    isDefault: {
        type: Boolean,
        default: false
    },
    archivedAt: {
        type: Date,
        default: null
    }
}, {
    timestamps: true
})

categorySchema.index({ userId: 1, type: 1, name: 1 }, { unique: true })

const Category = mongoose.model("Category", categorySchema)

module.exports = Category
