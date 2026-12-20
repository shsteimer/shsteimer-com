# shsteimer.coom

## Environments
- Preview: https://main--shsteimer-com-sb--shsteimer.aem.page/
- Live: https://main--shsteimer-com-sb--shsteimer.aem.live/

Content lives in Source Bus on the `shsteimer-com-sb` site; `www.shsteimer.com` is served from it by the CDN worker in `worker/`.

## Installation

```sh
npm i
```

## Linting

```sh
npm run lint
```

## Local development

1. Create a new repository based on the `aem-boilerplate` template and add a mountpoint in the `fstab.yaml`
1. Add the [AEM Code Sync GitHub App](https://github.com/apps/aem-code-sync) to the repository
1. Install the [AEM CLI](https://github.com/adobe/helix-cli): `npm install -g @adobe/aem-cli`
1. Add `AEM_PAGES_URL=https://main--shsteimer-com-sb--shsteimer.aem.page` to `.env`. Without it, `aem up` takes the site from the git remote and uses the old `shsteimer-com` site's content.
1. Start AEM Proxy: `aem up` (opens your browser at `http://localhost:3000`)
1. Open the `{repo}` directory in your favorite IDE and start coding :)
