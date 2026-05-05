import { McpServer, StdioServerTransport } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import { validateEmail } from "./tools/validate-email.js";
import { validateEmails } from "./tools/validate-emails.js";
import { suggestEmails } from "./tools/suggest-emails.js";

const server = new McpServer({
  name: "mailcheck-mcp",
  version: "0.2.0",
});

server.registerTool(
  "validate_email",
  {
    description:
      "Validate a single email address. Checks format, typos, disposable providers, DNS MX records, SMTP mailbox existence, catch-all domains, role-based addresses, and free providers. Returns a deliverability score (0-100) and detailed breakdown.",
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

server.registerTool(
  "suggest_emails",
  {
    description:
      "Given a domain and a person's name, generate and validate common email patterns (first.last@, flast@, first@, etc.). Returns ranked suggestions with scores. Useful for finding the right email format at a company for cold outreach.",
    inputSchema: z.object({
      domain: z
        .string()
        .describe("The company domain (e.g., 'company.com')"),
      firstName: z
        .string()
        .describe("Person's first name"),
      lastName: z
        .string()
        .describe("Person's last name"),
    }),
  },
  async ({ domain, firstName, lastName }) => {
    const result = await suggestEmails(domain, firstName, lastName);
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
