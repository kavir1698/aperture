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

export async function readTextFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsText(file);
  });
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
  ];
  const lower = modelId.toLowerCase();
  return imageModels.some((m) => lower.includes(m));
}
