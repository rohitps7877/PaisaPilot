const express = require("express")
const {
    createCategory,
    deleteCategory,
    getCategories
} = require("../controllers/categoryController")
const { requireUser } = require("../middlewares/authMiddleware")
const { validateBody } = require("../middlewares/validateBody")
const { categoryCreateSchema } = require("../services/financeValidation")

const router = express.Router()

router.use(requireUser)
router.get("/", getCategories)
router.post("/", validateBody(categoryCreateSchema), createCategory)
router.delete("/:id", deleteCategory)

module.exports = router
