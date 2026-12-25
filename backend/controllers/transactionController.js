const transactionService = require("../services/transactionService")

async function getTransactions(req, res) {
    const result = await transactionService.getTransactions(req.user._id, req.validatedQuery)
    res.json(result)
}

async function getTransaction(req, res) {
    const transaction = await transactionService.getTransaction(req.user._id, req.params.id)
    res.json({ transaction })
}

async function createTransaction(req, res) {
    const result = await transactionService.createTransaction(
        req.user._id,
        req.body,
        req.get("Idempotency-Key")
    )
    res.status(result.created ? 201 : 200).json({ transaction: result.transaction })
}

async function updateTransaction(req, res) {
    const transaction = await transactionService.updateTransaction(
        req.user._id,
        req.params.id,
        req.body
    )
    res.json({ transaction })
}

module.exports = {
    getTransactions,
    getTransaction,
    createTransaction,
    updateTransaction
}
