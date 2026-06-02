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

export function extractBase64ImagesFromContent(content: string): string[] {
  const images: string[] = [];
  const pattern = /!\[.*?\]\((data:image\/[^;]+;base64,[^)]+)\)/g;
  let match;
  while ((match = pattern.exec(content)) !== null) {
    const full = match[1];
    const b64 = full.split(",")[1];
    if (b64) images.push(b64);
  }
  const rawPattern = /data:image\/[^;]+;base64,([A-Za-z0-9+/=]+)/g;
  while ((match = rawPattern.exec(content)) !== null) {
    if (!images.includes(match[1])) {
      images.push(match[1]);
    }
  }
  return images;
}
