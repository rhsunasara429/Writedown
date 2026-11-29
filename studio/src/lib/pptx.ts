import pptxgen from "pptxgenjs";
import type { DeckSpec, ThemeName } from "./types";

const FONT = "Segoe UI";

interface Theme {
  bg: string;
  text: string;
  muted: string;
  accent: string;
  accent2: string;
}

const THEMES: Record<ThemeName, Theme> = {
  midnight: {
    bg: "0B101C",
    text: "F8FAFC",
    muted: "94A3B8",
    accent: "6366F1",
    accent2: "A78BFA",
  },
  light: {
    bg: "FFFFFF",
    text: "111827",
    muted: "64748B",
    accent: "4F46E5",
    accent2: "0EA5E9",
  },
  sunset: {
    bg: "1A121F",
    text: "FDF4FF",
    muted: "B8A6C9",
    accent: "F97316",
    accent2: "FB7185",
  },
};

const THEME_NAMES: ThemeName[] = ["midnight", "light", "sunset"];

interface ImageAsset {
  dataUrl: string;
  credit: string;
}

async function fetchImage(query: string): Promise<ImageAsset | null> {
  try {
    const res = await fetch(`/api/image?q=${encodeURIComponent(query)}`);
    if (!res.ok) return null;
    const creditHeader = res.headers.get("x-image-credit");
    const credit = creditHeader ? decodeURIComponent(creditHeader) : "";
    const blob = await res.blob();
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
    return { dataUrl, credit };
  } catch {
    return null;
  }
}

function slugify(value: string): string {
  const slug = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "document";
}

export async function downloadDeck(deck: DeckSpec): Promise<void> {
  const themeName = THEME_NAMES.includes(deck.theme as ThemeName)
    ? (deck.theme as ThemeName)
    : "midnight";
  const theme = THEMES[themeName];

  const pptx = new pptxgen();
  pptx.defineLayout({ name: "STUDIO_WIDE", width: 13.333, height: 7.5 });
  pptx.layout = "STUDIO_WIDE";
  pptx.author = "Agent Studio";
  pptx.title = deck.title;

  type Slide = ReturnType<typeof pptx.addSlide>;

  const total = deck.slides.length + 1;

  const rect = (
    slide: Slide,
    x: number,
    y: number,
    w: number,
    h: number,
    color: string,
    transparency = 0
  ) => {
    slide.addShape(pptx.ShapeType.rect, {
      x,
      y,
      w,
      h,
      fill: { color, transparency },
      line: { color, transparency: 100 },
      shadow: { type: "none" },
    });
  };

  const footer = (slide: Slide, index: number) => {
    rect(slide, 0, 7.36, 13.333, 0.14, theme.muted, 82);
    rect(slide, 0, 7.36, (13.333 * (index + 1)) / total, 0.14, theme.accent);
    slide.addText(
      `${String(index + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`,
      {
        x: 11.9,
        y: 6.9,
        w: 1.1,
        h: 0.35,
        fontSize: 11,
        color: theme.muted,
        align: "right",
        fontFace: FONT,
      }
    );
  };

  const addBullets = (slide: Slide, bullets: string[], y: number, size: number, height: number) => {
    const runs = bullets.flatMap((bullet) => [
      {
        text: "\u2014  ",
        options: { color: theme.accent, bold: true, breakLine: false },
      },
      {
        text: bullet,
        options: { color: theme.text, breakLine: true },
      },
    ]);
    slide.addText(runs, {
      x: 0.95,
      y,
      w: 11.4,
      h: height,
      fontSize: size,
      fontFace: FONT,
      color: theme.text,
      lineSpacingMultiple: 1.6,
      valign: "top",
      margin: 0,
    });
  };

  const coverImage = deck.cover_query ? await fetchImage(deck.cover_query) : null;
  const sectionImages = new Map<number, ImageAsset | null>();
  await Promise.all(
    deck.slides.map(async (slide, index) => {
      if (slide.layout === "section" && slide.image_query) {
        sectionImages.set(index, await fetchImage(slide.image_query));
      }
    })
  );

  const cover = pptx.addSlide();
  cover.background = { color: theme.bg };
  const textWidth = coverImage ? 6.1 : 11.5;
  cover.addText((deck.kicker || "College Presentation").toUpperCase(), {
    x: 0.9,
    y: 1.5,
    w: textWidth,
    h: 0.4,
    fontSize: 13,
    bold: true,
    color: theme.accent,
    fontFace: FONT,
  });
  cover.addText(deck.title, {
    x: 0.9,
    y: 2.0,
    w: textWidth,
    h: 2.5,
    fontSize: 42,
    bold: true,
    color: theme.text,
    fontFace: FONT,
    valign: "top",
  });
  rect(cover, 0.95, 4.6, 1.4, 0.07, theme.accent);
  cover.addText(deck.subtitle ?? "", {
    x: 0.9,
    y: 4.9,
    w: textWidth,
    h: 1.2,
    fontSize: 20,
    color: theme.muted,
    fontFace: FONT,
    valign: "top",
  });
  if (coverImage) {
    cover.addImage({
      data: coverImage.dataUrl,
      x: 7.0,
      y: 0,
      w: 6.333,
      h: 7.5,
      sizing: { type: "cover", w: 6.333, h: 7.5 },
    });
    if (coverImage.credit) {
      cover.addText(coverImage.credit, {
        x: 0.9,
        y: 6.98,
        w: 9.5,
        h: 0.3,
        fontSize: 9,
        color: theme.muted,
        fontFace: FONT,
      });
    }
  } else {
    rect(cover, 7.6, 1.2, 5.2, 5.2, theme.accent, 88);
    rect(cover, 8.6, 2.2, 4.2, 4.2, theme.accent2, 88);
  }
  footer(cover, 0);

  deck.slides.forEach((data, position) => {
    const slide = pptx.addSlide();
    slide.background = { color: theme.bg };
    const index = position + 1;

    if (data.layout === "section") {
      const image = sectionImages.get(position);
      if (image) {
        slide.addImage({
          data: image.dataUrl,
          x: 0,
          y: 0,
          w: 13.333,
          h: 7.5,
          sizing: { type: "cover", w: 13.333, h: 7.5 },
        });
        rect(slide, 0, 0, 13.333, 7.5, "000000", 38);
        if (image.credit) {
          slide.addText(image.credit, {
            x: 0.9,
            y: 6.98,
            w: 9.5,
            h: 0.3,
            fontSize: 9,
            color: "C9D0DA",
            fontFace: FONT,
          });
        }
      } else {
        rect(slide, 0, 0, 0.45, 7.5, theme.accent);
      }
      slide.addText(String(index).padStart(2, "0"), {
        x: 0.9,
        y: 2.15,
        w: 2.5,
        h: 1.2,
        fontSize: 64,
        bold: true,
        color: theme.accent,
        fontFace: FONT,
      });
      slide.addText(data.title, {
        x: 0.9,
        y: 3.45,
        w: 11.4,
        h: 1.6,
        fontSize: 40,
        bold: true,
        color: image ? "F8FAFC" : theme.text,
        fontFace: FONT,
        valign: "top",
      });
      if (data.kicker) {
        slide.addText(data.kicker.toUpperCase(), {
          x: 0.9,
          y: 5.15,
          w: 11.4,
          h: 0.5,
          fontSize: 14,
          bold: true,
          color: theme.muted,
          fontFace: FONT,
        });
      }
      if (data.notes) slide.addNotes(data.notes);
      footer(slide, index);
      return;
    }

    if (data.layout === "stat" && data.stat) {
      if (data.kicker) {
        slide.addText(data.kicker.toUpperCase(), {
          x: 0.9,
          y: 0.7,
          w: 11.5,
          h: 0.4,
          fontSize: 13,
          bold: true,
          color: theme.accent,
          fontFace: FONT,
        });
      }
      slide.addText(data.title, {
        x: 0.9,
        y: 1.15,
        w: 11.5,
        h: 1.0,
        fontSize: 30,
        bold: true,
        color: theme.text,
        fontFace: FONT,
      });
      slide.addText(data.stat.value, {
        x: 0.9,
        y: 2.6,
        w: 11.5,
        h: 1.8,
        fontSize: 88,
        bold: true,
        color: theme.accent,
        fontFace: FONT,
        valign: "top",
      });
      slide.addText(data.stat.label, {
        x: 0.9,
        y: 4.4,
        w: 11.5,
        h: 0.7,
        fontSize: 22,
        color: theme.muted,
        fontFace: FONT,
      });
      if (data.bullets?.length) addBullets(slide, data.bullets, 5.25, 17, 1.6);
      if (data.notes) slide.addNotes(data.notes);
      footer(slide, index);
      return;
    }

    if (data.layout === "quote" && data.quote) {
      slide.addText("\u201C", {
        x: 0.9,
        y: 1.1,
        w: 2.0,
        h: 1.5,
        fontSize: 110,
        bold: true,
        color: theme.accent,
        fontFace: FONT,
      });
      slide.addText(data.quote, {
        x: 0.9,
        y: 2.5,
        w: 11.5,
        h: 2.6,
        fontSize: 32,
        italic: true,
        color: theme.text,
        fontFace: FONT,
        valign: "top",
      });
      if (data.attribution) {
        slide.addText(`\u2014 ${data.attribution}`, {
          x: 0.9,
          y: 5.3,
          w: 11.5,
          h: 0.6,
          fontSize: 18,
          bold: true,
          color: theme.muted,
          fontFace: FONT,
        });
      }
      if (data.notes) slide.addNotes(data.notes);
      footer(slide, index);
      return;
    }

    if (data.kicker) {
      slide.addText(data.kicker.toUpperCase(), {
        x: 0.9,
        y: 0.7,
        w: 11.5,
        h: 0.4,
        fontSize: 13,
        bold: true,
        color: theme.accent,
        fontFace: FONT,
      });
    }
    slide.addText(data.title, {
      x: 0.9,
      y: 1.15,
      w: 11.5,
      h: 1.0,
      fontSize: 30,
      bold: true,
      color: theme.text,
      fontFace: FONT,
    });
    rect(slide, 0.95, 2.2, 1.3, 0.06, theme.accent);
    addBullets(slide, data.bullets ?? [], 2.6, 19, 4.3);
    if (data.notes) slide.addNotes(data.notes);
    footer(slide, index);
  });

  await pptx.writeFile({ fileName: `${slugify(deck.title)}.pptx` });
}
