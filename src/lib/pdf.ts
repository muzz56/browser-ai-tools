/** Plain text of each page of a PDF, extracted on the device with Mozilla's PDF.js (lazy-loaded). */
export async function pdfPages(file: Blob, onPage?: (done: number, total: number) => void): Promise<string[]> {
  const pdfjs = await import('pdfjs-dist');
  const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  const doc = await task.promise;
  const pages: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    let line = '';
    let out = '';
    let lastY: number | null = null;
    for (const item of content.items as any[]) {
      if (!('str' in item)) continue;
      const y = item.transform?.[5];
      if (lastY !== null && Math.abs(y - lastY) > 2) {
        out += line.trimEnd() + '\n';
        line = '';
      }
      line += item.str + (item.hasEOL ? '\n' : '');
      lastY = y;
    }
    out += line;
    pages.push(out.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim());
    onPage?.(i, doc.numPages);
  }
  await task.destroy();
  return pages.map(tidy);
}

/** Re-join hyphenated line breaks and single newlines inside paragraphs. */
const tidy = (s: string) =>
  s
    .replace(/(\w)-\n(\w)/g, '$1$2')
    .replace(/([^\n.!?:])\n(?=[a-z])/g, '$1 ')
    .trim();

/** Extract plain text from a PDF on the device. */
export async function pdfToText(file: Blob, onPage?: (done: number, total: number) => void): Promise<string> {
  return (await pdfPages(file, onPage)).join('\n\n');
}
