---
title: Connect a Gitea server
description: Use your own Gitea instance for sign-in, content, history, and media.
---

# Pages CMS with Gitea

This fork adds a Gitea REST backend to Pages CMS 3.9.0. It runs alongside the existing GitHub backend. You can leave the GitHub settings empty. Editors authenticate against one configured Gitea instance and write directly to branches they can access. The CMS keeps its own user and cache databases. Your files and commits stay in Gitea.

## Try it locally

Use Node.js 22.19 or later and pnpm 10.17.1. Run these commands in the fork's root directory.

```sh
pnpm install --frozen-lockfile
cp .env.example .env.local
chmod 600 .env.local
openssl rand -hex 32
```

In Gitea, open **Settings → Applications** and create a **confidential** OAuth2 application. For development, register this exact redirect URI.

```text
http://localhost:3000/api/auth/callback/gitea
```

Set these values in the untracked `.env.local`. Use the random output above for the authentication secret. Keep both secrets on the server.

```dotenv
BETTER_AUTH_SECRET=replace-with-the-random-value
BETTER_AUTH_URL=http://localhost:3000
DATABASE_URL=file:.data/pagescms.db
GITEA_BASE_URL=https://git.example.org
GITEA_OAUTH_CLIENT_ID=replace-with-client-id
GITEA_OAUTH_CLIENT_SECRET=replace-with-client-secret
```

```sh
pnpm db:migrate
pnpm dev
```

Open the site, choose **Sign in with Gitea**, and authorize access. Your account needs a verified primary email and write access to a repository with a branch. The editor requests read access to the user and organizations and write access to repositories. Use a dedicated account if you want to restrict which repositories it can access.

## Example content

Commit a file named `.pages.yml` at the root of your **content repository**. This example edits Markdown files with YAML front matter.

```yaml
media:
  input: static/uploads
  output: /uploads
content:
  - name: posts
    label: Dev log
    type: collection
    path: content/posts
    fields:
      - { name: title, label: Title, type: string, required: true }
      - { name: date, label: Date, type: date }
      - { name: draft, label: Draft, type: boolean, default: true }
      - { name: body, label: Body, type: rich-text }
  - name: releases
    label: Releases
    type: collection
    path: content/releases
    fields:
      - { name: title, label: Project, type: string, required: true }
      - { name: version, label: Version, type: string, required: true }
      - { name: date, label: Date, type: date }
      - { name: download, label: Download URL, type: string }
      - { name: body, label: Release notes, type: rich-text }
```

## Deployment and cache refresh

Use HTTPS. The default mount point is the site root. To serve the editor directly at `/cmseditor/`, configure both the Vite build and the Node runtime.

```dotenv
VITE_CMS_BASE_PATH=/cmseditor/
BETTER_AUTH_URL=https://example.org/cmseditor
```

Register `https://example.org/cmseditor/api/auth/callback/gitea` as the OAuth callback. Run `pnpm build` after changing the mount path. Serve the contents of `dist/client` at that prefix with a fallback to `/cmseditor/index.html` for client navigation. Forward `/cmseditor/api/` to the Node handler in `dist/server/server.js`, preserving the original path, host and HTTPS scheme. Do not strip the prefix. Only use the development server for local testing.

The upstream npm package and hosted site do not include this fork. On a shared origin, serve only trusted static content alongside the CMS.

Optionally set GITEA_WEBHOOK_SECRET to a separate random secret and configure a Gitea push webhook with the same secret at `https://example.org/cmseditor/api/webhook/gitea` (POST, JSON). A verified push invalidates cached branch content. Configure publication separately, for example with a Hugo build on pushes to main.

## Scope

Tested locally with Gitea 28.5.0. This adapter requires the multi-file contents endpoint for atomic edits and renames. GitHub App installation, collaborator invitations and template creation remain GitHub features. Gitea Actions depend on server capabilities and permissions and have not been validated. For large collections the adapter makes individual file reads in bounded batches.

For an optional write test, create a disposable private repository named `editor/blog` on `http://127.0.0.1:18765` with an initialized main branch. Supply a temporary access token through the GITEA_FIXTURE_TOKEN environment variable and run `pnpm exec vitest run src/server/gitea/live.test.ts`. The test writes real commits. Use a disposable instance only.
