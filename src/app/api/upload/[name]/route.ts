import { readUploadedImage } from "@/features/media/server/upload-storage";

export async function GET(_request: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const image = await readUploadedImage(name);
  if (!image) return new Response(null, { status: 404 });

  return new Response(new Uint8Array(image), {
    headers: { "Content-Type": "image/webp", "X-Content-Type-Options": "nosniff" },
  });
}
