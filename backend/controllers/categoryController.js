const categoryService = require("../services/categoryService")

async function getCategories(req, res) {
    const categories = await categoryService.getCategories(req.user._id)
    res.json({ categories })
}

async function createCategory(req, res) {
    const category = await categoryService.createCategory(req.user._id, req.body)
    res.status(201).json({ category })
}

async function deleteCategory(req, res) {
    await categoryService.deleteCategory(req.user._id, req.params.id)
    res.json({ message: "Category deleted" })
}

module.exports = {
    getCategories,
    createCategory,
    deleteCategory
}
