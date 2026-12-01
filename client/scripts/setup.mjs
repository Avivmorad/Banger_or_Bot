#!/usr/bin/env node
// Interactive local setup: writes client/.env.local from prompted values.
// Values are written only to the gitignored .env.local and are never printed.
import { existsSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { stdin as input, stdout as output } from "node:process";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

const envPath = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  ".env.local",
);

const fields = [
  {
    name: "NEXT_PUBLIC_SUPABASE_URL",
    prompt: "Supabase project URL (https://YOUR_PROJECT_REF.supabase.co)",
    validate: (value) => /^https?:\/\/\S+$/.test(value),
    required: true,
  },
  {
    name: "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    prompt: "Supabase publishable (anon) key",
    required: true,
  },
  {
    name: "NEXT_PUBLIC_SITE_URL",
    prompt: "Site URL",
    fallback: "http://localhost:3000",
  },
  {
    name: "SUPABASE_SERVICE_ROLE_KEY",
    prompt: "Supabase service-role key (server only; needed for round audio)",
  },
  {
    name: "JAMENDO_CLIENT_ID",
    prompt: "Jamendo client ID (server only; needed for real-track rounds)",
  },
];

const rl = createInterface({ input, terminal: false });
const queued = [];
const waiting = [];
let closed = false;
rl.on("line", (line) => {
  const next = waiting.shift();
  if (next) next(line);
  else queued.push(line);
});
rl.on("close", () => {
  closed = true;
  while (waiting.length) waiting.shift()("");
});

// Works for both interactive terminals and piped input (e.g. CI or scripts).
function ask(question) {
  output.write(question);
  if (queued.length) return Promise.resolve(queued.shift());
  if (closed) return Promise.resolve("");
  return new Promise((resolve) => waiting.push(resolve));
}

try {
  console.log("Banger or Bot local setup\n");
  console.log(
    "Press Enter to skip optional values. Values are saved only to the gitignored client/.env.local.\n",
  );

  if (existsSync(envPath)) {
    const answer = await ask(
      "client/.env.local already exists. Overwrite it? (y/N) ",
    );
    if (answer.trim().toLowerCase() !== "y") {
      console.log("Kept the existing file. Run `npm run dev` to start.");
      process.exit(0);
    }
  }

  const values = {};
  for (const field of fields) {
    const suffix = field.fallback
      ? ` [${field.fallback}]`
      : field.required
        ? ""
        : " (optional)";
    for (;;) {
      const raw = (await ask(`${field.prompt}${suffix}: `)).trim();
      const value = raw || field.fallback || "";
      if (!value && field.required) {
        if (closed) {
          console.error(`\n${field.name} is required. Setup stopped.`);
          process.exit(1);
        }
        console.log("  This value is required.");
        continue;
      }
      if (value && field.validate && !field.validate(value)) {
        console.log("  That does not look valid. Try again.");
        continue;
      }
      values[field.name] = value;
      break;
    }
  }

  const body = fields.map(({ name }) => `${name}=${values[name]}`).join("\n");
  await writeFile(envPath, `${body}\n`, { mode: 0o600 });

  console.log("\nWrote client/.env.local.");
  if (!values.SUPABASE_SERVICE_ROLE_KEY) {
    console.log(
      "Note: without the service-role key, rooms work but round audio cannot be prepared.",
    );
  }
  console.log(
    "Next: apply server/supabase/migrations, enable Anonymous Sign-Ins, then run `npm run dev`.",
  );
} finally {
  rl.close();
}
