const path = require("node:path")

require("dotenv").config({ path: path.join(__dirname, ".env") })

const dns = require("node:dns")
const app = require("./app")
const connectToDatabase = require("./config/database")
const env = require("./config/env")

async function startServer() {
    if (env.DNS_SERVERS.length > 0) {
        dns.setServers(env.DNS_SERVERS)
    }

    await connectToDatabase()

    app.listen(env.PORT, () => {
        console.log(`PaisaPilot API running on port ${env.PORT}`)
        console.log(`Gemini assistant ${env.GEMINI_API_KEY ? "configured" : "not configured"}`)
    })
}

startServer().catch((error) => {
    console.error("Unable to start the PaisaPilot API:", error.message)
    process.exit(1)
})
