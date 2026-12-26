import sharp from "sharp";
import { removeUploadedImage, writeUploadedImage } from "@/features/media/server/upload-storage";
import { MAX_IMAGE_BYTES } from "@/features/post/image-upload";
import { getUserFromToken } from "@/server/auth";
import { prisma } from "@/server/db";

export async function POST(request: Request) {
  const user = await getUserFromToken();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  if (Number(request.headers.get("content-length")) > MAX_IMAGE_BYTES) {
    return Response.json({ error: "Maximum image size is 4 MB" }, { status: 413 });
  }
  const reader = request.body?.getReader();
  if (!reader) return Response.json({ error: "Image required" }, { status: 400 });

  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_IMAGE_BYTES) {
      await reader.cancel();
      return Response.json({ error: "Maximum image size is 4 MB" }, { status: 413 });
    }
    chunks.push(value);
  }

  let image;
  try {
    const source = sharp(Buffer.concat(chunks), { limitInputPixels: 16_000_000 });
    const { format } = await source.metadata();
    if (format !== "jpeg" && format !== "png" && format !== "webp") {
      return Response.json({ error: "Only JPEG, PNG and WebP are allowed" }, { status: 415 });
    }
    image = await source.rotate().webp().toBuffer({ resolveWithObject: true });
  } catch {
    return Response.json({ error: "Invalid image" }, { status: 415 });
  }

  if (image.data.length > MAX_IMAGE_BYTES) {
    return Response.json({ error: "Maximum image size is 4 MB" }, { status: 413 });
  }
  const name = await writeUploadedImage(image.data);
  try {
    const media = await prisma.media.create({
      data: {
        uploaderId: user.id,
        type: "IMAGE",
        url: "/api/upload/" + name,
        mimeType: "image/webp",
        sizeBytes: image.data.length,
        width: image.info.width,
        height: image.info.height,
      },
      select: { id: true, url: true },
    });
    return Response.json(media, { status: 201 });
  } catch (error) {
    await removeUploadedImage(name).catch(() => undefined);
    throw error;
  }
}
