import path from "path"
import { defineConfig, loadEnv, type Plugin } from "vite"
import react from "@vitejs/plugin-react"

function localApiPlugin(): Plugin {
  return {
    name: "nutrivila-local-api",
    configureServer(server) {
      server.middlewares.use("/api/gerar-plano", async (req, res, next) => {
        if (!req.url || (req.url !== "/" && req.url !== "")) {
          return next()
        }

        const chunks: Buffer[] = []
        req.on("data", (chunk: Buffer) => chunks.push(chunk))
        req.on("end", async () => {
          try {
            const rawBody = Buffer.concat(chunks).toString("utf8")
            let parsedBody: unknown = {}
            if (rawBody) {
              try {
                parsedBody = JSON.parse(rawBody)
              } catch {
                parsedBody = rawBody
              }
            }

            const mod = await server.ssrLoadModule("/api/gerar-plano.ts")
            const handler = mod.default as (
              req: unknown,
              res: unknown
            ) => Promise<unknown>

            const mockReq = {
              method: req.method || "GET",
              headers: req.headers,
              body: parsedBody,
            }

            const mockRes = {
              statusCode: 200,
              setHeader(name: string, value: string) {
                res.setHeader(name, value)
                return this
              },
              status(code: number) {
                this.statusCode = code
                res.statusCode = code
                return this
              },
              json(payload: unknown) {
                if (!res.headersSent) {
                  res.setHeader("Content-Type", "application/json; charset=utf-8")
                }
                res.end(JSON.stringify(payload))
                return this
              },
            }

            await handler(mockReq, mockRes)
          } catch (err) {
            console.error("Erro no middleware local /api/gerar-plano:", err)
            if (!res.headersSent) {
              res.statusCode = 500
              res.setHeader("Content-Type", "application/json; charset=utf-8")
              res.end(
                JSON.stringify({
                  error:
                    err instanceof Error
                      ? err.message
                      : "Erro interno no servidor local.",
                })
              )
            }
          }
        })
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "")
  if (env.GEMINI_API_KEY && !process.env.GEMINI_API_KEY) {
    process.env.GEMINI_API_KEY = env.GEMINI_API_KEY
  }

  return {
    plugins: [react(), localApiPlugin()],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
  }
})
