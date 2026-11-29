# OpenDAL contributor cards

A card for everyone who has contributed to [Apache OpenDAL](https://opendal.apache.org): landed a change, reviewed a pull request, filed an issue or helped in a discussion. People are numbered in the order they first showed up and titled by what they did. Behind each card are a contribution wall, a release ribbon, a changelog and a list of their reviews, issues and discussions.

> An unofficial community project. Not affiliated with or endorsed by the Apache Software Foundation or the Apache OpenDAL project.

**Preview:** https://mattheliu.github.io/opendal-contributor-cards/

<p><img src="docs/screenshots/card-xuanwo.png" alt="Card No. 0001, Xuanwo, front and back" width="49%"> <img src="docs/screenshots/card-tison.png" alt="Card No. 0055, tison, front and back" width="49%"></p>

## How it works

```
GitHub GraphQL ──► .cache/history.json ─┐
  (who wrote each commit)               ├─► scripts/build.mjs ──► dist/
git clone of the repo ──────────────────┘     (one static page per person,
  (releases, order, full subjects)              the directory, avatars, assets)
```

- `project.mjs`: everything specific to OpenDAL: which tags count as releases, how a commit scope maps to an area (services, bindings, core…), the titles, the copy. The build knows nothing else about the project.
- `scripts/fetch-history.mjs`: pulls the default branch's history with each commit's authors and co-authors resolved to GitHub accounts. It's incremental.
- `scripts/fetch-activity.mjs`: pulls the contributions that aren't commits. It's incremental too, and the build leaves them out until a fetch has finished. What counts:
  - reviews on merged pull requests, credited to the release that shipped the change;
  - issues opened, except duplicates and ones labelled invalid or spam;
  - discussions started;
  - accepted answers to someone else's discussion.

  Comments and reactions don't count.
- `scripts/lib/model.mjs`: releases (each commit is credited to the first release containing it), identity resolution (noreply addresses, name aliases, bots), titles.
- `scripts/lib/avatars.mjs`: downloads avatars once and serves them with the site, so readers make no third-party requests.
- `scripts/lib/pages.mjs`: the HTML for both modes (below).
- `web/`: the browser side, with no dependencies and no build step:
  - `card.js`: draws a card on canvas.
  - `stage.js`: tilt, turn, light and save.
  - `page.js`: the wall, ribbon, changelog and jumps.
  - `directory.js`: the roster.
  - `ui.js`: what both pages share.

The look follows OpenDAL's own [design system](https://github.com/apache/opendal/blob/main/website/DESIGN_SYSTEM.md): system fonts, the ink scale, one blue accent, the bar motif.

## Run it

```bash
git clone --filter=blob:none --no-checkout https://github.com/apache/opendal .cache/repo
node scripts/fetch-history.mjs     # needs GITHUB_TOKEN or a signed-in `gh`
node scripts/fetch-activity.mjs
node scripts/build.mjs
npm run serve                      # http://localhost:8811
```

## Publish on GitHub Pages

`.github/workflows/pages.yml` rebuilds every day and on each push. To enable it, open Settings → Pages and set the source to "GitHub Actions". The default `GITHUB_TOKEN` can read the public history. The pages use relative links, so they work under `/<repo>/`.

## Leaving it out

Anyone can ask not to have a card: every page links to an issue form. Add their GitHub login (or, for someone without an account, the card's id) to `exclude` in `project.mjs`. They are left out entirely, and everyone else keeps their number, so links to existing cards never change.

## Trademarks and modes

Apache OpenDAL, OpenDAL, Apache and the OpenDAL logo are trademarks of the Apache Software Foundation. Under the [ASF trademark policy](https://www.apache.org/foundation/marks/), naming the project is fine, but using its logo for anything other than a link to the project needs written approval from the PMC or ASF Brand Management. Hence two modes:

- `community` (default) is safe to host anywhere. It names the project in plain type and never shows the logo, says it's unofficial, and links to opendal.apache.org instead of copying its navigation.
- `official` (`CARDS_MODE=official`) shows the logo and the website's navigation. Use it only as part of opendal.apache.org, or with the PMC's written approval.

## Credits

The idea of a per-contributor card, turned over to show what someone built, comes from [magpie's contributor cards](https://usemagpie.ai/docs/contributors). The code and design here are independent.

## License

Apache-2.0
