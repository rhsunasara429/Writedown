const MAX_CHARS = 190000;

export async function extractText(file: File): Promise<string> {
  const name = file.name.toLowerCase();
  let text = "";

  if (name.endsWith(".txt") || name.endsWith(".md")) {
    text = await file.text();
  } else if (name.endsWith(".pdf")) {
    const pdfjs = await import("pdfjs-dist");
    pdfjs.GlobalWorkerOptions.workerSrc = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;
    const data = new Uint8Array(await file.arrayBuffer());
    const pdf = await pdfjs.getDocument({ data }).promise;
    const pages = Math.min(pdf.numPages, 80);
    const chunks: string[] = [];
    for (let pageNumber = 1; pageNumber <= pages; pageNumber++) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      const pageText = content.items
        .map((item) => ("str" in item ? item.str : ""))
        .join(" ");
      chunks.push(pageText);
    }
    text = chunks.join("\n");
  } else if (name.endsWith(".docx")) {
    const mammoth = await import("mammoth");
    const result = await mammoth.extractRawText({
      arrayBuffer: await file.arrayBuffer(),
    });
    text = result.value;
  } else {
    throw new Error("Unsupported file type. Use PDF, DOCX, or TXT.");
  }

  const cleaned = text.replace(/\s+\n/g, "\n").trim();
  if (cleaned.length < 10) {
    throw new Error("Could not read any text from that file.");
  }
  return cleaned.slice(0, MAX_CHARS);
}
