# pages-cms_gitea

A self-hosted Pages CMS fork for **Gitea** and GitHub. Edit Markdown, data files and media from a browser. Each save commits directly to your repository. Dark mode is the initial preference, with Light and System available in account settings.

**[Set up Gitea OAuth and try the development blog example](docs/public/self-hosting/gitea.md)**

Based on [Pages CMS 3.9.0](https://github.com/hunvreus/pagescms) and adapted from [arossmann’s experimental Forgejo work](https://github.com/arossmann/pages-cms/commit/0a1b72af). This fork supplies the Gitea API, credential handling, repository wiring, push webhook and tests. It is independent of the hosted Pages CMS service.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/images/collection-dark.png">
  <img src=".github/images/collection-light.png" alt="Articles in Pages CMS, with thumbnails, authors and publication dates.">
</picture>

## Upstream Pages CMS resources

[Open Pages CMS](https://app.pagescms.org), connect your repository, and add a `.pages.yml` file to define what editors can change. Follow the [quick start](docs/public/quick-start.md) for a working example.

For coding agents, install the [Pages CMS skill](skills/pages-cms/SKILL.md) from the site repository you want to configure.

```sh
npx skills add hunvreus/pagescms --skill pages-cms
```

## Self-hosting

Run the setup wizard with Node.js 22.19 or newer.

```sh
npm create pagescms@latest -- my-cms
```

The wizard offers four deployment targets:

- [Node.js](docs/public/self-hosting/node.md)
- [Cloudflare Workers](docs/public/self-hosting/cloudflare.md)
- [Vercel](docs/public/self-hosting/vercel.md) (experimental)
- [Netlify](docs/public/self-hosting/netlify.md) (experimental)

For a self-hosted Gitea instance, see the [Gitea guide](docs/public/self-hosting/gitea.md).

Follow the [self-hosting guide](docs/public/self-hosting/index.md) to run your instance.

## Development

From the cloned repository, use Node.js 22.19 or newer and pnpm 10.

```sh
pnpm install
cp .env.example .env.local
pnpm setup:github-app
```

Choose **Local development** and set `BETTER_AUTH_SECRET` in `.env.local`. See [GitHub App setup](docs/development/authentication.md) for the webhook and credentials.

```sh
pnpm db:migrate
pnpm dev
```

Open [localhost:3000](http://localhost:3000). Run `pnpm validate` to check your changes.

## Documentation

- [Pages CMS documentation](https://pagescms.org/docs/)
- [Configuration reference](docs/public/reference.md)
- [Developer guides](docs/index.md)
- [Changelog](CHANGELOG.md)

## Support the project

- [Sponsor Pages CMS](https://github.com/sponsors/hunvreus)
- [Report a bug or request a feature](https://github.com/hunvreus/pagescms/blob/main/CONTRIBUTING.md)
- [Star the repository](https://github.com/hunvreus/pagescms)
- [Join the Discord](https://pagescms.org/chat)

## License

[MIT](LICENSE).
