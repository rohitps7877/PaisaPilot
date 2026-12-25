const accountService = require("../services/accountService")

async function getAccounts(req, res) {
    const accounts = await accountService.getAccounts(req.user._id)
    res.json({ accounts })
}

async function createAccount(req, res) {
    const account = await accountService.createAccount(req.user._id, req.body)
    res.status(201).json({ account })
}

async function updateAccount(req, res) {
    const account = await accountService.updateAccount(req.user._id, req.params.id, req.body)
    res.json({ account })
}

async function archiveAccount(req, res) {
    await accountService.archiveAccount(req.user._id, req.params.id)
    res.json({ message: "Account archived" })
}

module.exports = {
    getAccounts,
    createAccount,
    updateAccount,
    archiveAccount
}
