# aristurtle99.github.io

My personal site. Plain HTML, CSS and JavaScript: no framework.

## What's where

| Path | What it is | Edit it when… |
|---|---|---|
| `index.html` | Home page | changing the bio |
| `projects.html` | All projects | adding or updating a project |
| `404.html` | Shown by GitHub Pages for any address that doesn't exist | rarely |
| `contact.html` | Both email addresses with copy buttons | your email changes |
| `assets/og.png` | The 1200×630 image shown when the site link is shared (X, LinkedIn, WhatsApp). Set up by the og:/twitter: tags in each page's head | you change your tagline or fonts |
| `posts/*.md` | Blog posts in Markdown | writing a post |
| `build.py` | Turns posts into HTML | never (just run it) |
| `templates/` | HTML shells for post pages | changing how posts look |
| `writing/` | **Generated** by build.py | never by hand |
| `data/posts.json` | **Generated** by build.py | never by hand |
| `assets/style.css` | All styling | changing colours, fonts, spacing |
| `assets/theme.js` | Light/dark toggle | rarely |
| `assets/site.js` | Fills the data sections, quirk settings | choosing which quirks stay (`QUIRK_DEFAULTS`) |
| `quirks/` | Loss-landscape background, name + quote decode, bio attention | tweaking a quirk |
| `.nojekyll` | Tells GitHub Pages to serve files as-is | never |

## Preview locally

The home page loads its data with `fetch()`, which browsers block for
files opened directly (`file://`). So run a tiny local server:

```bash
cd aristurtle99.github.io
python -m http.server 8000
```

then open http://localhost:8000.

## Write a post

```bash
cp posts/_template.md posts/curious-agent.md   # edit it
pip install markdown                            # first time only
python build.py
```

## Publish

1. On GitHub, create a public repo named exactly **Aristurtle99.github.io**
2. Push this folder to it:
   ```bash
   git init
   git add .
   git commit -m "first version of the site"
   git branch -M main
   git remote add origin https://github.com/Aristurtle99/Aristurtle99.github.io.git
   git push -u origin main
   ```
3. Repo → Settings → Pages → Source: "Deploy from a branch", branch `main`, folder `/ (root)`
4. After a minute or two it's live at https://aristurtle99.github.io

After that, every `git push` updates the site.
