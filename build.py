"""
build.py — turns your Markdown posts into HTML pages.

Usage (from the site folder):
    pip install markdown
    python build.py

What it does:
  1. Reads every posts/*.md file (files starting with "_" are skipped,
     so posts/_template.md is never published)
  2. Splits each file into front matter (title, date, summary) and body
  3. Hides the LaTeX ($...$ and $$...$$) from the Markdown converter,
     converts the Markdown to HTML, then puts the LaTeX back
     (otherwise Markdown turns a_i * b_j into italics and breaks the maths)
  4. Pours the result into templates/post.html → writing/<name>.html
  5. Writes writing/index.html (all posts) and data/posts.json
     (the home page reads posts.json to show the latest 3)
"""

import html
import json
import re
from pathlib import Path

import markdown

SITE = Path(__file__).parent
POSTS_DIR = SITE / "posts"
OUTPUT_DIR = SITE / "writing"
TEMPLATES_DIR = SITE / "templates"
DATA_DIR = SITE / "data"


def split_front_matter(text):
    """Separate the block between the first two '---' lines from the body.

    A post starts like:
        ---
        title: My post
        date: 2026-12-30
        summary: One line about it.
        ---
        The body starts here...
    """
    lines = text.split("\n")
    if len(lines) == 0 or lines[0].strip() != "---":
        raise ValueError("A post must start with a '---' line")

    front = {}
    end_line = None
    for line_number in range(1, len(lines)):
        line = lines[line_number]
        if line.strip() == "---":
            end_line = line_number
            break
        if ":" in line:
            key, value = line.split(":", 1)  # split on the FIRST colon only
            front[key.strip()] = value.strip()

    if end_line is None:
        raise ValueError("Front matter never closed with a second '---' line")

    body = "\n".join(lines[end_line + 1:])
    return front, body


def protect_math(text):
    """Swap every LaTeX block for a placeholder like MATHBLOCK0END.

    Code blocks (between ``` fences) are left alone, so a '$' in a
    shell command doesn't get treated as maths.
    Returns the new text and the list of saved maths strings.
    """
    saved_math = []

    def save(match):
        saved_math.append(match.group(0))
        return "MATHBLOCK" + str(len(saved_math) - 1) + "END"

    # Splitting on ``` gives: [text, code, text, code, ...]
    chunks = text.split("```")
    for index in range(len(chunks)):
        is_code = index % 2 == 1
        if is_code:
            continue
        chunk = chunks[index]
        # Display maths first ($$ ... $$, may span lines), then inline ($ ... $)
        chunk = re.sub(r"\$\$.+?\$\$", save, chunk, flags=re.DOTALL)
        chunk = re.sub(r"\$[^\$\n]+?\$", save, chunk)
        chunks[index] = chunk

    return "```".join(chunks), saved_math


def restore_math(html_text, saved_math):
    """Put the LaTeX back where the placeholders are.

    html.escape turns < and > into &lt; and &gt; so the browser doesn't
    mistake them for tags. KaTeX reads them back correctly.
    """
    for index in range(len(saved_math)):
        placeholder = "MATHBLOCK" + str(index) + "END"
        html_text = html_text.replace(placeholder, html.escape(saved_math[index], quote=False))
    return html_text


def fill_template(template, values):
    """Replace {{key}} in the template with values[key]."""
    result = template
    for key in values:
        result = result.replace("{{" + key + "}}", values[key])
    return result


def format_date(iso_date):
    """'2026-12-30' -> '30 dec 2026' (same style as the home page)."""
    months = ["jan", "feb", "mar", "apr", "may", "jun",
              "jul", "aug", "sep", "oct", "nov", "dec"]
    year, month, day = iso_date.split("-")
    return str(int(day)) + " " + months[int(month) - 1] + " " + year


def build():
    post_template = (TEMPLATES_DIR / "post.html").read_text(encoding="utf-8")
    index_template = (TEMPLATES_DIR / "writing_index.html").read_text(encoding="utf-8")
    OUTPUT_DIR.mkdir(exist_ok=True)

    posts = []

    for path in sorted(POSTS_DIR.glob("*.md")):
        if path.name.startswith("_"):
            continue  # templates and drafts you don't want built

        front, body = split_front_matter(path.read_text(encoding="utf-8"))

        if front.get("draft", "false").lower() == "true":
            print("skipping draft:", path.name)
            continue

        slug = path.stem  # "curious-agent.md" -> "curious-agent"
        title = front.get("title", slug)
        date = front.get("date", "2026-01-01")
        summary = front.get("summary", "")
        # Optional: the picture shown when the post is shared (1200x630 works best).
        # Without it, the site-wide card (assets/og.png) is used.
        image = front.get("image", "assets/og.png")
        image_alt = front.get("image_alt", title)

        protected_body, saved_math = protect_math(body)
        body_html = markdown.markdown(protected_body, extensions=["fenced_code", "tables"])
        body_html = restore_math(body_html, saved_math)

        page = fill_template(post_template, {
            "title": html.escape(title),
            "date": format_date(date),
            "summary": html.escape(summary),
            "content": body_html,
            "slug": slug,
            "image": html.escape(image),
            "image_alt": html.escape(image_alt),
        })
        (OUTPUT_DIR / (slug + ".html")).write_text(page, encoding="utf-8")
        print("built:", "writing/" + slug + ".html")

        posts.append({"slug": slug, "title": title, "date": date, "summary": summary})

    # Newest first. ISO dates (YYYY-MM-DD) sort correctly as plain text.
    posts.sort(key=lambda post: post["date"], reverse=True)

    # The list on writing/index.html
    if len(posts) == 0:
        list_html = '<li class="empty-note">First posts coming soon: the curious agent writeup is up next.</li>'
    else:
        items = []
        for post in posts:
            items.append(
                '<li><span class="mono">' + format_date(post["date"]) + "</span>"
                + '<a href="' + post["slug"] + '.html">' + html.escape(post["title"]) + "</a></li>"
            )
        list_html = "\n".join(items)

    index_page = fill_template(index_template, {"post_list": list_html})
    (OUTPUT_DIR / "index.html").write_text(index_page, encoding="utf-8")
    print("built: writing/index.html")

    (DATA_DIR / "posts.json").write_text(json.dumps(posts, indent=2), encoding="utf-8")
    print("wrote: data/posts.json (" + str(len(posts)) + " posts)")


if __name__ == "__main__":
    build()
