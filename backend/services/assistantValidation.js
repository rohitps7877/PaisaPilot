const { z } = require("zod")

const assistantChatSchema = z.object({
    messages: z.array(z.object({
        role: z.enum(["user", "assistant"]),
        text: z.string().trim().min(1).max(500)
    })).min(1).max(8)
}).refine((body) => body.messages[body.messages.length - 1].role === "user", {
    message: "Send a question to the assistant"
})

module.exports = { assistantChatSchema }
