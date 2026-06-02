export function cn(...inputs: (string | undefined | false | null)[]) {
  return inputs.filter(Boolean).join(" ");
}

export async function fileToBase64(file: File): Promise<{ base64: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const base64 = result.split(",")[1];
      resolve({ base64, mimeType: file.type });
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export async function fileToBase64Full(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export async function readTextFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsText(file);
  });
}

export function isPdfFile(file: File): boolean {
  return file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
}

export function formatTimestamp(ts: number): string {
  return new Date(ts).toLocaleString();
}

export function isImageGenerationModel(modelId: string): boolean {
  const imageModels = [
    "stabilityai",
    "diffusion",
    "flux",
    "dall-e",
    "midjourney",
    "sdxl",
    "sd-",
    "playai",
    "recraft",
    "ideogram",
    "gemini",
    "imagen",
    "image",
    "stable",
  ];
  const lower = modelId.toLowerCase();
  return imageModels.some((m) => lower.includes(m));
}

export function getImageModelModalities(architecture?: { output_modalities?: string[] }): string[] | null {
  if (!architecture?.output_modalities?.length) return null;
  const hasImage = architecture.output_modalities.includes("image");
  if (!hasImage) return null;
  const hasText = architecture.output_modalities.includes("text");
  return hasText ? ["image", "text"] : ["image"];
}

export function extractBase64ImagesFromContent(content: string): string[] {
  return extractImagesFromContent(content);
}

export function extractImagesFromContent(content: string): string[] {
  const images: string[] = [];
  // Match all markdown image syntax: ![alt](url)
  const mdPattern = /!\[.*?\]\(([^)]+)\)/g;
  let match;
  while ((match = mdPattern.exec(content)) !== null) {
    const url = match[1];
    if (url.startsWith('data:image/') || isImageUrl(url)) {
      images.push(url);
    }
  }
  // Match raw data URIs
  const rawDataPattern = /data:image\/[^;]+;base64,[A-Za-z0-9+/=]+/g;
  while ((match = rawDataPattern.exec(content)) !== null) {
    if (!images.includes(match[0])) {
      images.push(match[0]);
    }
  }
  // Match raw image URLs in plain text (not already inside markdown)
  const rawUrlPattern = /https?:\/\/[^\s<>"']+\.(?:png|jpg|jpeg|gif|webp|bmp|svg)(?:\?[^\s<>"']*)?/gi;
  while ((match = rawUrlPattern.exec(content)) !== null) {
    if (!images.includes(match[0])) {
      images.push(match[0]);
    }
  }
  return images;
}

function isImageUrl(url: string): boolean {
  return /^https?:\/\/.+\.(png|jpg|jpeg|gif|webp|bmp|svg)(\?.*)?$/i.test(url) ||
    url.includes('openrouter.ai') ||
    url.includes('cdn.openrouter') ||
    url.includes('image-generation');
}
