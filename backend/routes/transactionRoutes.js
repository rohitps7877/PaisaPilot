const express = require("express")
const {
    createTransaction,
    getTransaction,
    getTransactions,
    updateTransaction
} = require("../controllers/transactionController")
const { requireUser } = require("../middlewares/authMiddleware")
const { validateBody } = require("../middlewares/validateBody")
const { validateQuery } = require("../middlewares/validateQuery")
const {
    transactionCreateSchema,
    transactionQuerySchema,
    transactionUpdateSchema
} = require("../services/financeValidation")

const router = express.Router()

router.use(requireUser)
router.get("/", validateQuery(transactionQuerySchema), getTransactions)
router.post("/", validateBody(transactionCreateSchema), createTransaction)
router.get("/:id", getTransaction)
router.patch("/:id", validateBody(transactionUpdateSchema), updateTransaction)

module.exports = router
