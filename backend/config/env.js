const { z } = require("zod")

const envSchema = z.object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().positive().default(3000),
    MONGODB_URI: z.string().min(1, "MONGODB_URI is required"),
    CLIENT_URL: z.string().url().default("http://localhost:5173"),
    GEMINI_API_KEY: z.string().default(""),
    GEMINI_MODEL: z.string().default("gemini-3.5-flash-lite"),
    TELEGRAM_BOT_TOKEN: z.string().default(""),
    TELEGRAM_BOT_USERNAME: z.string().default(""),
    TELEGRAM_WEBHOOK_SECRET: z.string().default(""),
    DNS_SERVERS: z.string().default("").transform((value) => (
        value.split(",").map((server) => server.trim()).filter(Boolean)
    ))
})

module.exports = envSchema.parse(process.env)
