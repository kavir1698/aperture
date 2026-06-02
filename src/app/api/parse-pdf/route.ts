import { NextRequest, NextResponse } from 'next/server';

let pdfjsLib: typeof import('pdfjs-dist') | null = null;

async function getPdfJs() {
  if (!pdfjsLib) {
    pdfjsLib = await import('pdfjs-dist');
    // Disable worker for server-side text extraction (worker not needed for text)
    pdfjsLib.GlobalWorkerOptions.workerSrc = '';
  }
  return pdfjsLib;
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

export async function POST(request: NextRequest) {
  try {
    let { base64 } = await request.json();
    if (!base64) {
      return NextResponse.json({ error: 'No base64 data provided' }, { status: 400 });
    }

    // Strip data URL prefix if present
    const dataUrlMatch = base64.match(/^data:.*;base64,(.*)$/);
    if (dataUrlMatch) {
      base64 = dataUrlMatch[1];
    }

    // Decode base64 to binary
    let pdfBuffer: Uint8Array;
    try {
      pdfBuffer = base64ToUint8Array(base64);
    } catch {
      return NextResponse.json({ error: 'Invalid base64 encoding' }, { status: 400 });
    }

    // Validate PDF header
    if (pdfBuffer.length < 5) {
      return NextResponse.json({ error: 'File too small to be a valid PDF' }, { status: 400 });
    }
    const header = String.fromCharCode(...pdfBuffer.slice(0, 5));
    if (!header.startsWith('%PDF')) {
      return NextResponse.json({ error: 'File does not appear to be a valid PDF' }, { status: 400 });
    }

    let pdfjs;
    try {
      pdfjs = await getPdfJs();
    } catch (err) {
      return NextResponse.json(
        { error: 'Failed to initialize PDF parser', details: String(err) },
        { status: 500 }
      );
    }

    const loadingTask = pdfjs.getDocument({ data: pdfBuffer });
    const pdf = await loadingTask.promise;

    const pages: string[] = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      const pageText = textContent.items
        .map((item) => {
          if ('str' in item) return item.str;
          return '';
        })
        .join(' ');
      pages.push(pageText);
    }

    return NextResponse.json({
      text: pages.join('\n\n--- Page Break ---\n\n'),
      pages: pdf.numPages,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { error: 'Failed to parse PDF', details: message },
      { status: 500 }
    );
  }
}