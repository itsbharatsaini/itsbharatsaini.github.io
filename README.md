# itsbharatsaini.github.io

Personal DevOps Engineer portfolio for **Bharat Saini** (`itsbharatsaini`).
Built as a zero-build, multi-page static website powered by 4 clean JSON files — no frameworks, no scattered per-project Markdown files, and shareable anchor links for every project (`projects.html#<project-id>`).

## Folder Structure

```text
itsbharatsaini.github.io/
├── .github/workflows/
│   └── validate.yml            # CI check for JS syntax, JSON data & broken local links
├── index.html                  # Full overview (Atlas, Dispatches, Timeline, Queue, Resume & Socials)
├── projects.html               # Projects grouped by company (filterable + modal details)
├── experience.html             # Career timeline, education & tech stack
├── certifications.html         # Certifications & trainings
├── contact.html                # Contact links, resume PDF preview & download
├── 404.html                    # Custom GitHub Pages 404 page
├── robots.txt                  # Search engine crawl rules
├── sitemap.xml                 # XML sitemap
├── css/
│   └── styles.css              # Pure white light mode + dark mode styles
├── js/
│   └── app.js                  # Shared header, nav drawer, footer, modal & page renderers
├── data/
│   ├── profile.json            # Bio, stats (with optional detail), socials, resume info, Wanderer, whatsNext & queue
│   ├── experience.json         # Companies, nested projects[] (with client + compulsory date), timeline
│   ├── skills.json             # Skill categories & tools
│   └── credentials.json        # Certifications, trainings & education
├── assets/
│   ├── favicon.svg             # Minimal SVG favicon
│   └── Bharat_Saini_5+Yr_DevOps.pdf
└── README.md
```

## Test Locally

Because the site fetches `data/*.json`, open it via a local HTTP server instead of double-clicking `index.html` (`file://` blocks `fetch()`):

```bash
python3 -m http.server 8000
```

Then open **http://localhost:8000** in your browser.

## Updating Content

- **Add a new project**: open `data/experience.json`, find the company under `companies[]`, and add a new object inside its `projects[]` array. Always include `date` (compulsory, e.g. `"2025"` or `"Mar 2025 – Jun 2025"`), `client` if applicable, and optional `links[]` (`[{ "label": "Diagram", "url": "https://..." }]`).
- **Update bio, stats, socials, or learning queue**: edit `data/profile.json`. `footprintStats` and `impactStats` support an optional `detail` field shown beneath each stat.
- **Update skills**: edit `data/skills.json`.
- **Add certifications or training**: edit `data/credentials.json`. Certifications support optional `date`, `expires`, `credentialId`, and `verifyUrl` fields.
- **Replace resume PDF**: overwrite `assets/Bharat_Saini_5+Yr_DevOps.pdf` (or update the filename in `data/profile.json`).

## Deploy to GitHub Pages

When you are ready to publish:

1. Push the contents of this folder to the root of your `itsbharatsaini/itsbharatsaini.github.io` repository on `main`.
2. In GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch (`main` / `/root`)**.
3. The included GitHub Actions workflow (`.github/workflows/validate.yml`) validates JSON syntax, JS syntax, unique project IDs, and local links on every push and PR.
