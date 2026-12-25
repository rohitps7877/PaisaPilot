const express = require("express")
const {
    archiveAccount,
    createAccount,
    getAccounts,
    updateAccount
} = require("../controllers/accountController")
const { requireUser } = require("../middlewares/authMiddleware")
const { validateBody } = require("../middlewares/validateBody")
const {
    accountCreateSchema,
    accountUpdateSchema
} = require("../services/financeValidation")

const router = express.Router()

router.use(requireUser)
router.get("/", getAccounts)
router.post("/", validateBody(accountCreateSchema), createAccount)
router.patch("/:id", validateBody(accountUpdateSchema), updateAccount)
router.delete("/:id", archiveAccount)

module.exports = router
