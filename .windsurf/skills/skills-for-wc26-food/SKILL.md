---
name: skills-for-wc26-food
description: Executable terminal commands for the wc26-food project — dev server, build, lint, and Supabase Edge Function deployment.
---

All commands must be run from the `wc26-food-fe/` directory (the Next.js app root).
The Supabase project ref is embedded in the Supabase config — use `npx supabase` (the CLI is installed as a dev dependency).

---

## Skill 1: Start Development Server

Run the Next.js dev server locally. Access via `http://localhost:3000` or the configured ngrok tunnel.

```bash
# Working directory: wc26-food-fe/
npm run dev
```

For mobile testing via ngrok (the project already has `allowedDevOrigins` configured for ngrok):
```bash
ngrok http 3000
```

---

## Skill 2: Build & Lint Check

Run a production build to catch TypeScript and Next.js errors before deployment.

```bash
# Working directory: wc26-food-fe/
npm run build
```

Run ESLint to catch code quality issues:
```bash
# Working directory: wc26-food-fe/
npm run lint
```

---

## Skill 3: Deploy Supabase Edge Functions

Deploy a single Edge Function to Supabase. Replace `{project-ref}` with your Supabase project reference ID (found in the Supabase dashboard → Settings → General).

Deploy `create-order`:
```bash
# Working directory: wc26-food-fe/
npx supabase functions deploy create-order --project-ref {project-ref}
```

Deploy `track-qr-scan`:
```bash
# Working directory: wc26-food-fe/
npx supabase functions deploy track-qr-scan --project-ref {project-ref}
```

Deploy both at once:
```bash
# Working directory: wc26-food-fe/
npx supabase functions deploy create-order --project-ref {project-ref} && npx supabase functions deploy track-qr-scan --project-ref {project-ref}
```

**Notes:**
- Each function has its own `deno.json` import map at `supabase/functions/{name}/deno.json`.
- `verify_jwt = false` is set in `supabase/config.toml` — functions are publicly accessible.
- Env vars (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`) are auto-injected by Supabase at runtime.
- Do NOT use `--no-verify-jwt` flag — it is already configured in `config.toml`.

---

## Skill 4: Check Supabase Function Logs

View recent invocation logs for a deployed Edge Function:

```bash
# Working directory: wc26-food-fe/
npx supabase functions logs create-order --project-ref {project-ref}
npx supabase functions logs track-qr-scan --project-ref {project-ref}
```

---

## Skill 5: Install / Reinstall Dependencies

```bash
# Working directory: wc26-food-fe/
npm install
```

After adding a new npm package:
```bash
npm install {package-name}
```

**Never install Node packages inside `supabase/functions/` — Edge Functions use Deno import maps (esm.sh URLs in `deno.json`).**
