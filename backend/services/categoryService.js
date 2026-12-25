const mongoose = require("mongoose")
const Category = require("../models/Category")
const Transaction = require("../models/Transaction")
const createHttpError = require("../utils/httpError")

const defaultCategories = [
    { name: "Food", type: "expense" },
    { name: "Transport", type: "expense" },
    { name: "Shopping", type: "expense" },
    { name: "Bills", type: "expense" },
    { name: "Health", type: "expense" },
    { name: "Other", type: "expense" },
    { name: "Salary", type: "income" },
    { name: "Gift", type: "income" },
    { name: "Other", type: "income" }
]

async function getCategories(userId) {
    const operations = defaultCategories.map((category) => ({
        updateOne: {
            filter: { userId, type: category.type, name: category.name },
            update: {
                $setOnInsert: {
                    ...category,
                    userId,
                    isDefault: true,
                    archivedAt: null
                }
            },
            upsert: true
        }
    }))

    try {
        await Category.bulkWrite(operations, { ordered: false })
    } catch (error) {
        const hasDuplicateKeyError = error.code === 11000
            || error.writeErrors?.some((writeError) => writeError.code === 11000)

        if (!hasDuplicateKeyError) {
            throw error
        }

        await Category.bulkWrite(operations, { ordered: false })
    }

    return Category.find({ userId, archivedAt: null })
        .sort({ type: 1, name: 1 })
        .lean()
}

async function createCategory(userId, details) {
    try {
        return await Category.create({ ...details, userId })
    } catch (error) {
        if (error.code === 11000) {
            throw createHttpError(409, "A category with this name already exists")
        }

        throw error
    }
}

async function deleteCategory(userId, categoryId) {
    if (!mongoose.isValidObjectId(categoryId)) {
        throw createHttpError(400, "Choose a valid category")
    }

    const category = await Category.findOne({ _id: categoryId, userId })

    if (!category) {
        throw createHttpError(404, "Category not found")
    }

    if (category.isDefault) {
        throw createHttpError(409, "Default categories cannot be deleted")
    }

    const isInUse = await Transaction.exists({
        userId,
        categoryId: category._id,
        voidedAt: null
    })

    if (isInUse) {
        throw createHttpError(409, "This category is used by a transaction")
    }

    await Category.deleteOne({ _id: category._id, userId })
}

module.exports = {
    getCategories,
    createCategory,
    deleteCategory
}
