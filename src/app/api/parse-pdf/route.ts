import { NextRequest, NextResponse } from 'next/server';
import path from 'path';
import { pathToFileURL } from 'url';

let pdfjsLib: typeof import('pdfjs-dist') | null = null;
let pdfjsInitError: string | null = null;

async function getPdfJs() {
  if (pdfjsInitError) throw new Error(pdfjsInitError);
  if (pdfjsLib) return pdfjsLib;
  try {
    pdfjsLib = await import('pdfjs-dist');
    // Set workerSrc to the actual worker file for server-side text extraction
    const workerPath = path.resolve(process.cwd(), 'node_modules/pdfjs-dist/build/pdf.worker.mjs');
    pdfjsLib.GlobalWorkerOptions.workerSrc = pathToFileURL(workerPath).href;
  } catch (err) {
    pdfjsInitError = `pdfjs-dist import failed: ${String(err)}`;
    throw new Error(pdfjsInitError);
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

    // Strip data URL prefix if present (client may send full data: URI)
    const dataUrlMatch = base64.match(/^data:.*;base64,(.*)$/);
    if (dataUrlMatch) {
      base64 = dataUrlMatch[1];
    }

    let pdfBuffer: Uint8Array;
    try {
      pdfBuffer = base64ToUint8Array(base64);
    } catch {
      return NextResponse.json({ error: 'Invalid base64 encoding' }, { status: 400 });
    }

    if (pdfBuffer.length < 5) {
      return NextResponse.json({ error: 'File too small to be a valid PDF (under 5 bytes)' }, { status: 400 });
    }
    const header = String.fromCharCode(...pdfBuffer.slice(0, 5));
    if (!header.startsWith('%PDF')) {
      return NextResponse.json(
        { error: `File does not start with '%PDF' (got '${header}'). Is this a valid PDF?` },
        { status: 400 }
      );
    }

    const pdfjs = await getPdfJs();

    let pdf;
    try {
      const loadingTask = pdfjs.getDocument({ data: pdfBuffer });
      pdf = await loadingTask.promise;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const stack = err instanceof Error ? err.stack : undefined;
      console.error('[parse-pdf] getDocument failed:', msg);
      if (stack) console.error('[parse-pdf] Stack:', stack);
      return NextResponse.json(
        { error: 'Failed to open PDF document', details: msg },
        { status: 400 }
      );
    }

    const pages: string[] = [];
    const errors: string[] = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      try {
        const page = await pdf.getPage(i);
        const textContent = await page.getTextContent();
        const pageText = textContent.items
          .map((item) => {
            return ('str' in item ? item.str : '') as string;
          })
          .join(' ');
        pages.push(pageText);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        errors.push(`Page ${i}: ${msg}`);
        // Include a placeholder so page count stays correct
        pages.push(`[Error extracting text from page ${i}]`);
      }
    }

    const result = {
      text: pages.join('\n\n--- Page Break ---\n\n'),
      pages: pdf.numPages,
    };

    if (errors.length > 0 && errors.length === pdf.numPages) {
      return NextResponse.json(
        { error: 'Failed to extract text from all pages', details: errors.join('; ') },
        { status: 500 }
      );
    }

    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[parse-pdf] Fatal error:', message);
    return NextResponse.json(
      { error: 'Failed to parse PDF', details: message },
      { status: 500 }
    );
  }
}