import { NextRequest, NextResponse } from 'next/server';

let pdfjsLib: typeof import('pdfjs-dist') | null = null;

async function getPdfJs() {
  if (!pdfjsLib) {
    pdfjsLib = await import('pdfjs-dist');
    pdfjsLib.GlobalWorkerOptions.workerSrc = '';
  }
  return pdfjsLib;
}

export async function POST(request: NextRequest) {
  try {
    const { base64 } = await request.json();
    if (!base64) {
      return NextResponse.json({ error: 'No base64 data provided' }, { status: 400 });
    }

    const pdfBuffer = Buffer.from(base64, 'base64');
    const pdfjs = await getPdfJs();

    const loadingTask = pdfjs.getDocument({ data: new Uint8Array(pdfBuffer) });
    const pdf = await loadingTask.promise;

    const pages: string[] = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      const pageText = (textContent.items as Array<{ str?: string }>)
        .map((item) => item.str || '')
        .join(' ');
      pages.push(pageText);
    }

    return NextResponse.json({
      text: pages.join('\n\n--- Page Break ---\n\n'),
      pages: pdf.numPages,
    });
  } catch (err) {
    return NextResponse.json(
      { error: 'Failed to parse PDF', details: String(err) },
      { status: 500 }
    );
  }
}
