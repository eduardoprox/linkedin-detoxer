<p align="center">
  <img src="icons/icon128.png" width="96" height="96" alt="LinkedIn Detoxer icon">
</p>

<h1 align="center">LinkedIn Detoxer</h1>

<p align="center">
  A Chrome extension to clean up your LinkedIn feed.<br>
  Filter posts by your own keywords, hide sponsored content, keep only English posts,<br>
  and decide which rules apply to your 1st-degree connections.
</p>

---

## Features

- **Keyword filter.** Hide any post that mentions a term on your list. Matching ignores case and accents, and a trailing `*` matches variations (`layoff*` also catches `layoffs`). The list is fully editable from the popup.
- **Sponsored posts.** Hide posts labeled *Promoted*, *Sponsored*, *Promovido* or *Patrocinado*.
- **English-only mode.** Hide posts that are not written in English.
- **Rules per connection level.** Exempt your 1st-degree connections from the language filter, and choose whether keyword rules apply to them too.
- **Collapse or remove.** Hidden posts can either:
  - **collapse** into a slim bar (`Hidden post · reason — click to show`) that you can click to reveal the post, or
  - **disappear** from the feed entirely.
- **Counter.** The popup shows how many posts have been hidden so far.

### Default keywords

The extension ships with a starter list aimed at the most draining feed content, in English and Portuguese:

| Topic | Examples |
| --- | --- |
| Layoffs | `layoff*`, `laid off`, `downsizing`, `demissao`, `fui desligad*` |
| Job hunting | `#opentowork`, `open to work`, `looking for new opportunities`, `recolocacao` |
| Personal announcements | `happy to announce`, `thrilled to share`, `estou feliz em anunciar` |
| New roles and promotions | `starting a new position`, `got promoted`, `work anniversary`, `fui promovid*` |

Edit, remove or add anything you like. Use **Restore default terms** in the popup to get the original list back.

## Installation

The extension isn't on the Chrome Web Store, so you load it in developer mode:

1. Download this repository (**Code → Download ZIP**) and extract it, or `git clone` it.
2. Open `chrome://extensions`.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and select the folder that contains `manifest.json`.
5. Pin the extension from the puzzle-piece menu so the icon shows in the toolbar.
6. Reload your LinkedIn feed.

Chrome reads the extension from that folder every time it starts, so keep the folder where it is.
After pulling updates, click the reload (↻) button on the extension's card in `chrome://extensions`.

It also works in other Chromium-based browsers (Edge, Brave, Arc, Opera) with the same steps.

## Settings

Click the toolbar icon to open the popup:

| Setting | What it does |
| --- | --- |
| Filter on | Turns everything on or off. |
| Collapse / Remove | Show a click-to-reveal bar, or make hidden posts vanish. |
| English only | Hide posts that aren't in English. |
| ↳ Except 1st-degree connections | Your direct connections are shown in any language. |
| ↳ Also hide posts with little text | Hide posts whose language can't be detected (image-only posts, "Congrats!"). Off by default. |
| Hide sponsored posts | Hide promoted content. |
| Hide posts with these terms | Turn the keyword filter on or off. |
| ↳ Also applies to 1st-degree connections | When off, your direct connections are never hidden for keywords. |
| Term list | One term per line. Case and accents are ignored; a trailing `*` matches any ending. |

Settings sync across your Chrome profile.

## How it decides

Only what the post visibly shows is analyzed:

- **Comments are ignored**, so a commenter's name, connection level or badge never decides whether a post is hidden.
- **Profile badges are ignored.** The #OpenToWork photo frame comes with hidden text for screen readers ("Name, Open to work"). That text isn't shown on screen, so it doesn't count. Being open to work doesn't get anyone's post hidden; writing about it does.

1. **Sponsored:** looks for the *Promoted* or *Sponsored* label in the post header.
2. **Keywords:** searches the visible post text (author header, text, shared content), normalized (lowercase, no accents), matching whole words.
3. **Language:** reads only the author's text, not LinkedIn's buttons and labels. It counts common words in English and in other languages (Portuguese, Spanish, French, Italian and German), and checks for non-Latin scripts. Only when that is inconclusive does it fall back to Chrome's built-in language detector. When in doubt, the post stays visible.
4. **Connection level:** reads the `• 1st` / `• 1º` badge next to the author's name. If a connection only liked or commented on someone else's post, the original author's level is what counts.

## Privacy

- Everything runs locally in your browser. No servers, no analytics, no tracking.
- The only permission is `storage`, used to save your settings and the hidden-post counter.
- The extension only runs on `linkedin.com`, and it only reads the feed page you already have open.

## When LinkedIn changes its layout

LinkedIn changes its HTML often and uses obfuscated class names. If posts stop being filtered, the selectors at the top of [`content.js`](content.js) (`POST_SELECTOR` and `TEXT_SELECTOR`) usually need updating.

One rule matters a lot: **never insert or remove elements inside the feed.** LinkedIn renders it with React and server-side hydration, and extra DOM nodes break it (React error #418), which stops infinite scroll. The extension only adds `data-*` attributes to posts, and [`content.css`](content.css) handles the hiding and the "Hidden post" bar.

## Development

```
├── manifest.json   # Manifest V3
├── filters.js      # Pure logic: keyword matching and language heuristic (no DOM)
├── content.js      # Finds feed posts and hides the ones that match
├── content.css     # Collapsed bar and remove mode
├── popup.html/js   # Settings popup
├── icons/          # Toolbar and store icons
└── tests/          # Tests for filters.js
```

Run the tests with Node.js 18 or later:

```
node tests/filters.test.js
```

The popup UI is in Portuguese for now. Translations are welcome.

## Contributing

Issues and pull requests are welcome, especially:

- selector updates when LinkedIn changes its layout,
- language-detection false positives (please include the post text),
- translations of the popup.

## Disclaimer

LinkedIn Detoxer is an independent project. It is not affiliated with, endorsed by or sponsored by LinkedIn Corporation. LinkedIn is a trademark of LinkedIn Corporation.

## License

[MIT](LICENSE) © Eduardo Prox
