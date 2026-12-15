# Runbook: <app>

## Go-live

Order matters: env, merge, build, verification. A step that fails stops the go-live. `scripts/` below is the `project-deploy` skill's folder.

### 1. Env

Names and sources live in `deploy/env.manifest`, never values. Every variable the site needs must be listed, because the panel API replaces the whole set.

```
scripts/panel-env.sh --dry-run deploy/env.manifest
scripts/panel-env.sh deploy/env.manifest
```

Dry run first: read the DELETE list. `HOSTINGER_API_TOKEN` comes from the environment. Without an API token, `--clipboard` feeds the panel one value at a time. Setting the env restarts the Node process, so do it right before the merge.

If the manifest has an `@check mtls` line, the client certificate pair is verified before anything is sent; `scripts/mtls-check.sh` also runs on its own.

### 2. Merge

Merge the PR. The host's git integration starts the build.

### 3. Build

Watch the build until it completes. A failed build stops here: report the error, do not retry blindly.

### 4. Verification

- Health endpoint returns 200
- A sign-in works end to end
- An e-mail is actually delivered (check the mailbox, not the provider's "accepted")
- An upload is actually served: `S3_ENDPOINT=... S3_ACCESS_KEY_ID=... S3_SECRET_ACCESS_KEY=... S3_BUCKET=... S3_PUBLIC_URL=... S3_FORBIDDEN_BUCKET=... scripts/s3-scope-check.sh`
- No new errors in the browser console

### Sample `deploy/env.manifest`

```
@site <username> <domain>
@check mtls PG_SSL_CERT PG_SSL_KEY PG_SSL_CLIENT_CA

NODE_ENV literal:production
APP_URL literal:https://<domain>
DATABASE_URL prompt
PG_SSL_CERT file:<path>/client.crt
PG_SSL_KEY file:<path>/client.key
PG_SSL_CLIENT_CA file:<path>/client-ca.crt
PG_SSL_CA clipboard
SESSION_SECRET generate:32
S3_ACCESS_KEY_ID prompt
S3_SECRET_ACCESS_KEY prompt
```

Sources: `prompt` (hidden terminal input), `clipboard` (multi-line PEM), `file:<path>`, `b64file:<path>` (the file base64-encoded on one line, for apps that read PEMs that way; `@check` still reads the original file), `generate:<bytes>` (stored in the password manager when the script pauses), `literal:<value>` (non-secrets only).

## Releases

| Date | Commit | Change |
|---|---|---|
