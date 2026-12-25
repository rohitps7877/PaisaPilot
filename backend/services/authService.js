const crypto = require("node:crypto")
const bcrypt = require("bcryptjs")
const Session = require("../models/Session")
const User = require("../models/User")

const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000

function hashToken(token) {
    // The database stores a hash, never a usable session token.
    return crypto.createHash("sha256").update(token).digest("hex")
}

function createSessionToken() {
    return crypto.randomBytes(32).toString("hex")
}

async function createAccount({ name, email, password }) {
    const passwordHash = await bcrypt.hash(password, 12)
    let user

    try {
        user = await User.create({ name, email, passwordHash })
    } catch (error) {
        if (error.code === 11000) {
            const duplicateError = new Error("An account with this email already exists")
            duplicateError.statusCode = 409
            throw duplicateError
        }

        throw error
    }

    const token = createSessionToken()
    await Session.create({
        userId: user._id,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + SESSION_DURATION_MS)
    })

    return { user, token }
}

async function createSession({ email, password }) {
    const user = await User.findOne({ email }).select("+passwordHash")
    const passwordMatches = user && await bcrypt.compare(password, user.passwordHash)

    if (!passwordMatches) {
        const loginError = new Error("Email or password is incorrect")
        loginError.statusCode = 401
        throw loginError
    }

    const token = createSessionToken()
    await Session.create({
        userId: user._id,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + SESSION_DURATION_MS)
    })

    return { user, token }
}

async function findUserBySession(token) {
    if (!token) {
        return null
    }

    const session = await Session.findOne({
        tokenHash: hashToken(token),
        expiresAt: { $gt: new Date() }
    })

    if (!session) {
        return null
    }

    return User.findById(session.userId)
}

async function endSession(token) {
    await Session.deleteOne({ tokenHash: hashToken(token) })
}

module.exports = {
    SESSION_DURATION_MS,
    createAccount,
    createSession,
    findUserBySession,
    endSession
}
