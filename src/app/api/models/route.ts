import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  const apiKey = request.headers.get('x-openrouter-key');
  if (!apiKey) {
    return NextResponse.json({ error: 'API key required' }, { status: 401 });
  }

  try {
    const res = await fetch('https://openrouter.ai/api/v1/models?output_modalities=all', {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'HTTP-Referer': request.headers.get('referer') || 'http://localhost:3000',
        'X-Title': 'Aperture',
      },
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: `OpenRouter error: ${res.status}` },
        { status: res.status }
      );
    }

    const data = await res.json();
    return NextResponse.json(data);
  } catch {
    return NextResponse.json(
      { error: 'Failed to fetch models' },
      { status: 500 }
    );
  }
}
