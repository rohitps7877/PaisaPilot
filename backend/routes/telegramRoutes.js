const express = require("express")
const { createLinkCode, webhook } = require("../controllers/telegramController")
const { requireUser } = require("../middlewares/authMiddleware")

const router = express.Router()

router.post("/link-code", requireUser, createLinkCode)
router.post("/webhook", webhook)

module.exports = router
