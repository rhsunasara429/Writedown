import argparse
import hashlib
import io
import json
import os
import re
import sys
import time
from pathlib import Path

import requests
from dotenv import load_dotenv
from PIL import Image
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN
from pptx.oxml.ns import qn
from pptx.util import Inches, Pt

MODELS = [
    "gemini-3.8-flash",
    "gemini-3.7-flash",
    "gemini-3.6-flash",
    "gemini-3.5-flash",
    "gemini-3-flash-preview",
    "gemini-3.1-flash-lite",
    "gemini-flash-lite-latest",
]
API_URL = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"

THEMES = {
    "midnight": {
        "bg": RGBColor(0x0B, 0x10, 0x1C),
        "text": RGBColor(0xF8, 0xFA, 0xFC),
        "muted": RGBColor(0x94, 0xA3, 0xB8),
        "accent": RGBColor(0x63, 0x66, 0xF1),
        "accent2": RGBColor(0xA7, 0x8B, 0xFA),
    },
    "light": {
        "bg": RGBColor(0xFF, 0xFF, 0xFF),
        "text": RGBColor(0x11, 0x18, 0x27),
        "muted": RGBColor(0x64, 0x74, 0x8B),
        "accent": RGBColor(0x4F, 0x46, 0xE5),
        "accent2": RGBColor(0x0E, 0xA5, 0xE9),
    },
    "sunset": {
        "bg": RGBColor(0x1A, 0x12, 0x1F),
        "text": RGBColor(0xFD, 0xF4, 0xFF),
        "muted": RGBColor(0xB8, 0xA6, 0xC9),
        "accent": RGBColor(0xF9, 0x73, 0x16),
        "accent2": RGBColor(0xFB, 0x71, 0x85),
    },
}

PROMPT = """You are a senior presentation designer for college students.
Topic: {topic}

Design a visually rich presentation. Return ONLY valid JSON:
{{
  "title": "punchy deck title, max 8 words",
  "subtitle": "one clear subtitle",
  "kicker": "short category label",
  "theme": "midnight or light or sunset",
  "cover_query": "2-4 word stock photo search keywords for the cover",
  "slides": [
    {{
      "layout": "bullets | stat | quote | section",
      "kicker": "short label",
      "title": "punchy headline, max 8 words",
      "bullets": ["3 to 4 bullets, each under 12 words"],
      "stat": {{"value": "e.g. 85%", "label": "what it means in one line"}},
      "quote": "a memorable line",
      "attribution": "who said it",
      "image_query": "2-4 word stock photo search keywords for this section",
      "notes": "2-3 sentences of speaker notes"
    }}
  ]
}}

Rules:
- 8 to 9 content slides total.
- Never use generic titles like Introduction, Overview, or Conclusion.
- Include exactly one section slide near the middle, one stat slide, and one quote slide.
- Bullets must be specific, insightful, and short. No filler.
- Speaker notes must sound like a student explaining the slide naturally.
- Choose the theme that fits the topic mood.
"""


def parse_json(text: str) -> dict:
    text = text.strip()
    text = re.sub(r"^```(?:json)?|```$", "", text, flags=re.MULTILINE).strip()
    return json.loads(text)


def get_outline(topic: str, api_key: str) -> dict:
    payload = {
        "contents": [{"parts": [{"text": PROMPT.format(topic=topic)}]}],
        "generationConfig": {"responseMimeType": "application/json", "temperature": 0.9},
    }
    last_error = ""
    for model in MODELS:
        url = API_URL.format(model=model)
        try:
            resp = requests.post(url, params={"key": api_key}, json=payload, timeout=60)
        except requests.RequestException as exc:
            last_error = f"{model}: {exc.__class__.__name__}"
            print(f"{model} timed out, trying next model...")
            continue
        if resp.status_code == 200:
            text = resp.json()["candidates"][0]["content"]["parts"][0]["text"]
            return parse_json(text)
        last_error = f"{model} {resp.status_code}: {resp.text[:200]}"
        print(f"{model} busy ({resp.status_code}), trying next model...")
    sys.exit(f"Gemini request failed ({last_error})")


def demo_outline(topic: str) -> dict:
    return {
        "title": topic,
        "subtitle": "A clear, visual walkthrough",
        "kicker": "Student Presentation",
        "theme": "midnight",
        "cover_query": "abstract knowledge network",
        "slides": [
            {
                "layout": "bullets",
                "kicker": "The Big Picture",
                "title": "Why This Topic Matters Now",
                "bullets": [
                    "It shapes how we study, work and communicate",
                    "The field is moving faster than most courses",
                    "Students who understand it get an edge",
                ],
                "notes": "Start with why the audience should care.",
            },
            {
                "layout": "bullets",
                "kicker": "Core Idea",
                "title": "The One Idea to Remember",
                "bullets": [
                    "Small inputs compound into large outcomes",
                    "Feedback loops drive most of the change",
                    "The basics explain most real-world cases",
                ],
                "notes": "Explain the central idea in plain language.",
            },
            {
                "layout": "stat",
                "kicker": "By the Numbers",
                "title": "The Scale of the Shift",
                "stat": {"value": "10x", "label": "faster adoption than the previous decade"},
                "bullets": ["Driven by cheaper tools and open access"],
                "notes": "Pause on the number and let it land.",
            },
            {
                "layout": "section",
                "kicker": "Part Two",
                "title": "How It Actually Works",
                "image_query": "network nodes technology",
                "notes": "Transition to the mechanics.",
            },
            {
                "layout": "bullets",
                "kicker": "Evidence",
                "title": "What the Research Shows",
                "bullets": [
                    "Results repeat across subjects and levels",
                    "The gains are largest for beginners",
                    "Consistency beats intensity",
                ],
                "notes": "Cite the pattern, not a single study.",
            },
            {
                "layout": "quote",
                "kicker": "Perspective",
                "title": "A Thought to Sit With",
                "quote": "The best way to predict the future is to invent it.",
                "attribution": "Alan Kay",
                "notes": "Use this as a reflective pause.",
            },
            {
                "layout": "bullets",
                "kicker": "Risks",
                "title": "What Could Go Wrong",
                "bullets": [
                    "Overconfidence in tools we do not understand",
                    "Unequal access widens the gap",
                    "Hype outruns evidence",
                ],
                "notes": "Balance the optimism with honest risks.",
            },
            {
                "layout": "bullets",
                "kicker": "Takeaways",
                "title": "What This Means for Students",
                "bullets": [
                    "Learn the fundamentals, not just the tools",
                    "Build small projects every week",
                    "Share what you learn publicly",
                ],
                "notes": "End with concrete actions.",
            },
        ],
    }


def add_rect(slide, left, top, width, height, color, alpha=None):
    shape = slide.shapes.add_shape(
        MSO_SHAPE.RECTANGLE, Inches(left), Inches(top), Inches(width), Inches(height)
    )
    shape.fill.solid()
    shape.fill.fore_color.rgb = color
    shape.line.fill.background()
    shape.shadow.inherit = False
    if alpha is not None:
        solid = shape.fill._xPr.find(qn("a:solidFill"))
        clr = solid.find(qn("a:srgbClr")) if solid is not None else None
        if clr is not None:
            clr.append(clr.makeelement(qn("a:alpha"), {"val": str(int(alpha * 1000))}))
    return shape


def add_text(slide, left, top, width, height, text, size, color, bold=False,
             italic=False, align=PP_ALIGN.LEFT):
    frame = slide.shapes.add_textbox(
        Inches(left), Inches(top), Inches(width), Inches(height)
    ).text_frame
    frame.word_wrap = True
    para = frame.paragraphs[0]
    para.alignment = align
    run = para.add_run()
    run.text = text
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.italic = italic
    run.font.color.rgb = color
    run.font.name = "Segoe UI"
    return frame


def add_bullets(slide, left, top, width, height, bullets, theme, size=19):
    frame = slide.shapes.add_textbox(
        Inches(left), Inches(top), Inches(width), Inches(height)
    ).text_frame
    frame.word_wrap = True
    for index, bullet in enumerate(bullets):
        para = frame.paragraphs[0] if index == 0 else frame.add_paragraph()
        dash = para.add_run()
        dash.text = "\u2014  "
        dash.font.size = Pt(size)
        dash.font.bold = True
        dash.font.color.rgb = theme["accent"]
        dash.font.name = "Segoe UI"
        text = para.add_run()
        text.text = bullet
        text.font.size = Pt(size)
        text.font.color.rgb = theme["text"]
        text.font.name = "Segoe UI"
        para.space_after = Pt(16)


def add_footer(slide, theme, index, total):
    add_rect(slide, 0, 7.36, 13.333, 0.14, theme["muted"], alpha=18)
    add_rect(slide, 0, 7.36, 13.333 * (index + 1) / total, 0.14, theme["accent"])
    add_text(slide, 11.9, 6.9, 1.1, 0.35, f"{index + 1:02d} / {total:02d}",
             11, theme["muted"], align=PP_ALIGN.RIGHT)


def add_picture_cover(slide, image, left, top, width, height):
    pic = slide.shapes.add_picture(
        str(image), Inches(left), Inches(top), Inches(width), Inches(height)
    )
    img_ratio = 16 / 9
    box_ratio = width / height
    if img_ratio > box_ratio:
        excess = 1 - (box_ratio / img_ratio)
        pic.crop_left = excess / 2
        pic.crop_right = excess / 2
    else:
        excess = 1 - (img_ratio / box_ratio)
        pic.crop_top = excess / 2
        pic.crop_bottom = excess / 2


def add_cover(prs, blank, theme, outline, image, credit, total):
    slide = prs.slides.add_slide(blank)
    add_rect(slide, 0, 0, 13.333, 7.5, theme["bg"])
    text_width = 6.1 if image else 11.5
    add_text(slide, 0.9, 1.5, text_width, 0.4,
             (outline.get("kicker") or "College Presentation").upper(),
             13, theme["accent"], bold=True)
    add_text(slide, 0.9, 2.0, text_width, 2.5, outline["title"],
             42, theme["text"], bold=True)
    add_rect(slide, 0.95, 4.6, 1.4, 0.07, theme["accent"])
    add_text(slide, 0.9, 4.9, text_width, 1.2,
             outline.get("subtitle", ""), 20, theme["muted"])
    if image:
        add_picture_cover(slide, image, 7.0, 0, 6.333, 7.5)
        add_credit(slide, credit_text(credit), theme["muted"])
    else:
        add_rect(slide, 7.6, 1.2, 5.2, 5.2, theme["accent"], alpha=12)
        add_rect(slide, 8.6, 2.2, 4.2, 4.2, theme["accent2"], alpha=12)
    add_footer(slide, theme, 0, total)
    return slide


def add_bullets_slide(prs, blank, theme, data, index, total):
    slide = prs.slides.add_slide(blank)
    add_rect(slide, 0, 0, 13.333, 7.5, theme["bg"])
    if data.get("kicker"):
        add_text(slide, 0.9, 0.7, 11.5, 0.4, data["kicker"].upper(),
                 13, theme["accent"], bold=True)
    add_text(slide, 0.9, 1.15, 11.5, 1.0, data["title"],
             30, theme["text"], bold=True)
    add_rect(slide, 0.95, 2.2, 1.3, 0.06, theme["accent"])
    add_bullets(slide, 0.95, 2.6, 11.4, 4.3, data.get("bullets") or [], theme)
    add_footer(slide, theme, index, total)
    return slide


def add_stat(prs, blank, theme, data, index, total):
    slide = prs.slides.add_slide(blank)
    add_rect(slide, 0, 0, 13.333, 7.5, theme["bg"])
    if data.get("kicker"):
        add_text(slide, 0.9, 0.7, 11.5, 0.4, data["kicker"].upper(),
                 13, theme["accent"], bold=True)
    add_text(slide, 0.9, 1.15, 11.5, 1.0, data["title"],
             30, theme["text"], bold=True)
    stat = data.get("stat") or {}
    add_text(slide, 0.9, 2.6, 11.5, 1.8, stat.get("value", ""),
             88, theme["accent"], bold=True)
    add_text(slide, 0.9, 4.4, 11.5, 0.7, stat.get("label", ""),
             22, theme["muted"])
    bullets = data.get("bullets") or []
    if bullets:
        add_bullets(slide, 0.95, 5.25, 11.4, 1.6, bullets, theme, size=17)
    add_footer(slide, theme, index, total)
    return slide


def add_quote(prs, blank, theme, data, index, total):
    slide = prs.slides.add_slide(blank)
    add_rect(slide, 0, 0, 13.333, 7.5, theme["bg"])
    add_text(slide, 0.9, 1.1, 2.0, 1.5, "\u201C", 110, theme["accent"], bold=True)
    add_text(slide, 0.9, 2.5, 11.5, 2.6, data.get("quote", ""),
             32, theme["text"], italic=True)
    if data.get("attribution"):
        add_text(slide, 0.9, 5.3, 11.5, 0.6, f"\u2014 {data['attribution']}",
                 18, theme["muted"], bold=True)
    add_footer(slide, theme, index, total)
    return slide


def add_section(prs, blank, theme, data, image, credit, index, total):
    slide = prs.slides.add_slide(blank)
    if image:
        slide.shapes.add_picture(str(image), 0, 0, Inches(13.333), Inches(7.5))
        add_rect(slide, 0, 0, 13.333, 7.5, RGBColor(0x00, 0x00, 0x00), alpha=62)
        text_color = RGBColor(0xF8, 0xFA, 0xFC)
        add_credit(slide, credit_text(credit), RGBColor(0xC9, 0xD0, 0xDA))
    else:
        add_rect(slide, 0, 0, 13.333, 7.5, theme["bg"])
        add_rect(slide, 0, 0, 0.45, 7.5, theme["accent"])
        text_color = theme["text"]
    add_text(slide, 0.9, 2.15, 2.5, 1.2, f"{index + 1:02d}",
             64, theme["accent"], bold=True)
    add_text(slide, 0.9, 3.45, 11.4, 1.6, data["title"],
             40, text_color, bold=True)
    if data.get("kicker"):
        add_text(slide, 0.9, 5.15, 11.4, 0.5, data["kicker"].upper(),
                 14, theme["muted"], bold=True)
    add_footer(slide, theme, index, total)
    return slide


def fetch_image(query, cache_dir):
    key = hashlib.sha1(query.encode("utf-8")).hexdigest()[:16]
    path = cache_dir / f"{key}.jpg"
    meta_path = cache_dir / f"{key}.json"
    if path.exists() and path.stat().st_size > 10000:
        credit = {}
        if meta_path.exists():
            try:
                credit = json.loads(meta_path.read_text(encoding="utf-8"))
            except (OSError, json.JSONDecodeError):
                credit = {}
        return path, credit
    try:
        resp = requests.get(
            "https://api.openverse.org/v1/images/",
            params={"q": query, "page_size": 5},
            timeout=30,
        )
        if resp.status_code != 200:
            print(f"Image search failed ({resp.status_code}), continuing without it.")
            return None, {}
        for item in resp.json().get("results", []):
            url = item.get("url")
            if not url:
                continue
            try:
                img = requests.get(url, timeout=60)
                Image.open(io.BytesIO(img.content)).verify()
            except (requests.RequestException, OSError):
                continue
            if img.status_code == 200 and len(img.content) > 30000:
                cache_dir.mkdir(parents=True, exist_ok=True)
                path.write_bytes(img.content)
                credit = {
                    "creator": item.get("creator") or "Unknown",
                    "license": (item.get("license") or "").upper(),
                    "version": item.get("license_version") or "",
                }
                meta_path.write_text(json.dumps(credit), encoding="utf-8")
                return path, credit
    except requests.RequestException:
        print("Image search failed, continuing without it.")
    return None, {}


def credit_text(credit):
    if not credit:
        return ""
    name = credit.get("creator", "Unknown")
    license_name = credit.get("license", "")
    version = credit.get("version", "")
    label = f"{license_name} {version}".strip()
    return f"Photo: {name} \u00b7 {label} \u00b7 Openverse"


def add_credit(slide, text, color):
    if text:
        add_text(slide, 0.9, 6.98, 9.5, 0.3, text, 9, color)


def build_deck(outline: dict, out_path: Path, theme_name=None, use_images=True) -> None:
    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)
    blank = prs.slide_layouts[6]

    chosen = (theme_name or outline.get("theme") or "midnight").lower()
    theme = THEMES.get(chosen, THEMES["midnight"])
    slides = outline.get("slides", [])
    total = len(slides) + 1

    cache_dir = out_path.parent / ".image-cache"
    cover_image = None
    cover_credit = {}
    section_images = {}
    if use_images:
        print("Searching cover image...")
        cover_image, cover_credit = fetch_image(
            outline.get("cover_query") or outline.get("title", ""), cache_dir
        )
        for position, data in enumerate(slides):
            if data.get("layout") == "section":
                print("Searching section image...")
                section_images[position] = fetch_image(
                    data.get("image_query") or data.get("title", ""), cache_dir
                )

    add_cover(prs, blank, theme, outline, cover_image, cover_credit, total)

    for position, data in enumerate(slides):
        layout = data.get("layout", "bullets")
        if layout == "section":
            image, credit = section_images.get(position, (None, {}))
            slide = add_section(prs, blank, theme, data, image, credit,
                                position + 1, total)
        elif layout == "stat" and data.get("stat"):
            slide = add_stat(prs, blank, theme, data, position + 1, total)
        elif layout == "quote" and data.get("quote"):
            slide = add_quote(prs, blank, theme, data, position + 1, total)
        else:
            slide = add_bullets_slide(prs, blank, theme, data, position + 1, total)
        if data.get("notes"):
            slide.notes_slide.notes_text_frame.text = data["notes"]

    out_path.parent.mkdir(parents=True, exist_ok=True)
    prs.save(out_path)


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate a designed PPTX deck from a topic.")
    parser.add_argument("topic", nargs="*", help="Presentation topic")
    parser.add_argument("--demo", action="store_true", help="Build a deck without calling the AI")
    parser.add_argument("--out", default=None, help="Output file path")
    parser.add_argument("--theme", choices=sorted(THEMES), default=None)
    parser.add_argument("--no-images", action="store_true", help="Skip AI image generation")
    args = parser.parse_args()

    topic = " ".join(args.topic).strip() or input("Presentation topic: ").strip()
    if not topic:
        sys.exit("No topic given.")

    load_dotenv()
    api_key = os.getenv("GEMINI_API_KEY", "").strip()

    if args.demo or not api_key:
        if not args.demo:
            print("GEMINI_API_KEY not set - building a demo deck instead.")
        outline = demo_outline(topic)
    else:
        print(f"Asking Gemini for an outline: {topic}")
        outline = get_outline(topic, api_key)

    slug = re.sub(r"[^a-z0-9]+", "-", topic.lower()).strip("-") or "deck"
    out_path = Path(args.out) if args.out else Path("output") / f"{slug}.pptx"
    build_deck(outline, out_path, theme_name=args.theme, use_images=not args.no_images)
    print(f"Saved: {out_path.resolve()}")


if __name__ == "__main__":
    main()
