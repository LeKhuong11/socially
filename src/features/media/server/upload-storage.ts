import "server-only";

import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";

function uploadDirectory() {
  return join(process.cwd(), "public", "uploads");
}

export async function writeUploadedImage(data: Buffer) {
  const name = randomUUID() + ".webp";
  const directory = uploadDirectory();
  await mkdir(directory, { recursive: true });
  await writeFile(join(directory, name), data, { flag: "wx" });
  return name;
}

export async function readUploadedImage(name: string) {
  if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\.webp$/.test(name)) return null;

  return readFile(join(uploadDirectory(), name)).catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return null;
    throw error;
  });
}

export function removeUploadedImage(name: string) {
  return unlink(join(uploadDirectory(), name));
}
