const geminiService = require("../services/geminiService")

async function chat(req, res) {
    const reply = await geminiService.askGemini(req.user._id, req.body.messages)
    res.json({ reply })
}

module.exports = { chat }
