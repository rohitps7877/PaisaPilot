const env = require("../config/env")
const {
    createAccount,
    createSession,
    endSession,
    SESSION_DURATION_MS
} = require("../services/authService")

const sessionCookieName = "paisapilot_session"

function setSessionCookie(res, token) {
    res.cookie(sessionCookieName, token, {
        httpOnly: true,
        secure: env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: SESSION_DURATION_MS,
        path: "/"
    })
}

function clearSessionCookie(res) {
    res.clearCookie(sessionCookieName, {
        httpOnly: true,
        secure: env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/"
    })
}

function publicUser(user) {
    return {
        id: user.id,
        name: user.name,
        email: user.email
    }
}

async function register(req, res) {
    const { user, token } = await createAccount(req.body)
    setSessionCookie(res, token)
    res.status(201).json({ user: publicUser(user) })
}

async function login(req, res) {
    const { user, token } = await createSession(req.body)
    setSessionCookie(res, token)
    res.json({ user: publicUser(user) })
}

async function logout(req, res) {
    const token = req.cookies[sessionCookieName]

    if (token) {
        await endSession(token)
    }

    clearSessionCookie(res)
    res.status(204).end()
}

async function getCurrentUser(req, res) {
    res.json({ user: publicUser(req.user) })
}

module.exports = {
    register,
    login,
    logout,
    getCurrentUser
}
