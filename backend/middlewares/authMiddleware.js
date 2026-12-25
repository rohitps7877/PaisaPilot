const { findUserBySession } = require("../services/authService")

async function requireUser(req, res, next) {
    const token = req.cookies.paisapilot_session
    const user = await findUserBySession(token)

    if (!user) {
        return res.status(401).json({ message: "Please log in to continue" })
    }

    req.user = user
    next()
}

module.exports = { requireUser }
