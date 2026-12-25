const express = require("express")
const { rateLimit } = require("express-rate-limit")
const { chat } = require("../controllers/assistantController")
const { requireUser } = require("../middlewares/authMiddleware")
const { validateBody } = require("../middlewares/validateBody")
const { assistantChatSchema } = require("../services/assistantValidation")

const router = express.Router()
const assistantLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { message: "Please wait before sending another assistant message." }
})

router.use(requireUser)
router.post("/chat", assistantLimiter, validateBody(assistantChatSchema), chat)

module.exports = router
