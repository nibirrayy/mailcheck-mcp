import { McpServer, StdioServerTransport, WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { serve } from "@hono/node-server";
import * as z from "zod/v4";
import { validateEmail } from "./tools/validate-email.js";
import { validateEmails } from "./tools/validate-emails.js";
import { suggestEmails } from "./tools/suggest-emails.js";

function registerTools(mcp: McpServer) {
  mcp.registerTool(
    "validate_email",
    {
      description:
        "Validate a single email address. Checks format, typos, disposable providers, DNS MX records, SMTP mailbox existence, catch-all domains, role-based addresses, and free providers. Returns a deliverability score (0-100) and detailed breakdown.",
      inputSchema: z.object({
        email: z.string().describe("The email address to validate"),
      }),
    },
    async ({ email }) => {
      const result = await validateEmail(email);
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    },
  );

  mcp.registerTool(
    "validate_emails",
    {
      description:
        "Validate a batch of email addresses (max 50). Runs the same checks as validate_email on each address in parallel. Returns an array of results plus a summary.",
      inputSchema: z.object({
        emails: z.array(z.string()).min(1).max(50).describe("Array of email addresses to validate (max 50)"),
      }),
    },
    async ({ emails }) => {
      const result = await validateEmails(emails);
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    },
  );

  mcp.registerTool(
    "suggest_emails",
    {
      description:
        "Given a domain and a person's name, generate and validate common email patterns (first.last@, flast@, first@, etc.). Includes nickname variants (e.g., William -> will, bill). Returns ranked suggestions with scores. Useful for finding the right email format at a company for cold outreach.",
      inputSchema: z.object({
        domain: z.string().describe("The company domain (e.g., 'company.com')"),
        firstName: z.string().describe("Person's first name"),
        lastName: z.string().describe("Person's last name"),
      }),
    },
    async ({ domain, firstName, lastName }) => {
      const result = await suggestEmails(domain, firstName, lastName);
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    },
  );
}

function createMcpServer(): McpServer {
  const mcp = new McpServer({ name: "mailcheck-mcp", version: "0.3.0" });
  registerTools(mcp);
  return mcp;
}

const httpPort = process.env.MAILCHECK_PORT ? Number(process.env.MAILCHECK_PORT) : 0;
const apiKey = process.env.MAILCHECK_API_KEY;

async function main() {
  if (httpPort) {
    const httpMcp = createMcpServer();
    const httpTransport = new WebStandardStreamableHTTPServerTransport();
    await httpMcp.connect(httpTransport);

    const app = new Hono();
    app.use("*", cors({
      origin: "*",
      allowMethods: ["GET", "POST", "DELETE", "OPTIONS"],
      allowHeaders: ["Content-Type", "mcp-session-id", "Last-Event-ID", "mcp-protocol-version", "Authorization"],
      exposeHeaders: ["mcp-session-id", "mcp-protocol-version"],
    }));

    if (apiKey) {
      app.use("/mcp", async (c, next) => {
        const auth = c.req.header("Authorization");
        if (auth !== `Bearer ${apiKey}`) {
          return c.json({ error: "Unauthorized" }, 401);
        }
        await next();
      });
    }

    app.get("/health", (c) => c.json({ status: "ok", name: "mailcheck-mcp", version: "0.3.0" }));
    app.all("/mcp", (c) => httpTransport.handleRequest(c.req.raw));

    serve({ fetch: app.fetch, port: httpPort });
    console.error(`mailcheck-mcp HTTP on port ${httpPort}`);
    console.error(`  Health: http://localhost:${httpPort}/health`);
    console.error(`  MCP:    http://localhost:${httpPort}/mcp`);
    if (apiKey) console.error("  Auth:   API key required (MAILCHECK_API_KEY)");

    const stdioMcp = createMcpServer();
    await stdioMcp.connect(new StdioServerTransport());
  } else {
    const mcp = createMcpServer();
    await mcp.connect(new StdioServerTransport());
  }
}

main().catch((err) => {
  console.error("Fatal:", err);
  process.exit(1);
});
