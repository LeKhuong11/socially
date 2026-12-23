import path from "path";
import fs from "fs/promises";
import crypto from "crypto";
import sharp from "sharp";
import { config } from "@/server/config";

export const UPLOAD_DIR = config.storage.uploadDir;

const MAX_SIZE = 5 * 1024 * 1024; // 5MB
const ALLOWED_FORMATS = ["jpeg", "png", "webp", "gif"];

export async function saveImage(file: File) {
  if (file.size > MAX_SIZE) throw new Error("Ảnh tối đa 5MB");

  const buffer = Buffer.from(await file.arrayBuffer());

  // Đọc ảnh thật bằng sharp: file giả đuôi .jpg sẽ bị lỗi ở đây
  const meta = await sharp(buffer).metadata();
  if (!meta.format || !ALLOWED_FORMATS.includes(meta.format)) {
    throw new Error("Chỉ chấp nhận jpg, png, webp, gif");
  }

  const now = new Date();
  const folder = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, "0")}`;
  const id = crypto.randomUUID();
  const storageKey = `${folder}/${id}.webp`;
  const thumbnailKey = `${folder}/${id}_thumb.webp`;

  await fs.mkdir(path.join(UPLOAD_DIR, folder), { recursive: true });

  // Ảnh chính: xoay theo EXIF, giới hạn 2048px, đổi sang webp
  const main = await sharp(buffer)
    .rotate()
    .resize({ width: 2048, height: 2048, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer({ resolveWithObject: true });

  await fs.writeFile(path.join(UPLOAD_DIR, storageKey), main.data);

  // Thumbnail 400px
  await sharp(buffer)
    .rotate()
    .resize({ width: 400, height: 400, fit: "cover" })
    .webp({ quality: 75 })
    .toFile(path.join(UPLOAD_DIR, thumbnailKey));

  return {
    storageKey,
    thumbnailKey,
    mimeType: "image/webp",
    fileName: file.name.slice(0, 255),
    sizeBytes: main.info.size,
    width: main.info.width,
    height: main.info.height,
  };
}

export async function deleteFiles(...keys: (string | null | undefined)[]) {
  for (const k of keys) {
    if (!k) continue;
    await fs.rm(path.join(UPLOAD_DIR, k), { force: true });
  }
}

export const mediaUrl = (key: string) => `/api/media/${key}`;
