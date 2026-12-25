const express = require("express")
const { rateLimit } = require("express-rate-limit")
const {
    getCurrentUser,
    login,
    logout,
    register
} = require("../controllers/authController")
const { requireUser } = require("../middlewares/authMiddleware")
const { validateBody } = require("../middlewares/validateBody")
const { loginSchema, registerSchema } = require("../services/authValidation")

const router = express.Router()
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { message: "Too many login attempts. Please try again later." }
})

router.post("/register", authLimiter, validateBody(registerSchema), register)
router.post("/login", authLimiter, validateBody(loginSchema), login)
router.post("/logout", logout)
router.get("/me", requireUser, getCurrentUser)

module.exports = router
