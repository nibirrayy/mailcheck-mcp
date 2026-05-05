import { McpServer, StdioServerTransport } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import { validateEmail } from "./tools/validate-email.js";
import { validateEmails } from "./tools/validate-emails.js";

const server = new McpServer({
  name: "mailcheck-mcp",
  version: "0.1.0",
});

server.registerTool(
  "validate_email",
  {
    description:
      "Validate a single email address. Checks format, typos, disposable providers, DNS MX records, and SMTP mailbox existence. Returns a detailed breakdown of each check.",
    inputSchema: z.object({
      email: z
        .string()
        .describe("The email address to validate"),
    }),
  },
  async ({ email }) => {
    const result = await validateEmail(email);
    return {
      content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
    };
  },
);

server.registerTool(
  "validate_emails",
  {
    description:
      "Validate a batch of email addresses (max 50). Runs the same checks as validate_email on each address in parallel. Returns an array of results plus a summary.",
    inputSchema: z.object({
      emails: z
        .array(z.string())
        .min(1)
        .max(50)
        .describe("Array of email addresses to validate (max 50)"),
    }),
  },
  async ({ emails }) => {
    const result = await validateEmails(emails);
    return {
      content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
    };
  },
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error("Fatal:", err);
  process.exit(1);
});
