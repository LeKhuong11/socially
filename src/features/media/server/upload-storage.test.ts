import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { readUploadedImage, removeUploadedImage, writeUploadedImage } from "./upload-storage";

const { mkdir, readFile, unlink, writeFile } = vi.hoisted(() => ({
  mkdir: vi.fn(),
  readFile: vi.fn(),
  unlink: vi.fn(),
  writeFile: vi.fn(),
}));

vi.mock("node:fs/promises", () => ({ mkdir, readFile, unlink, writeFile }));

beforeEach(() => vi.resetAllMocks());

describe("upload storage", () => {
  const directory = join(process.cwd(), "public", "uploads");

  it("writes, reads and removes the same file under public/uploads", async () => {
    const data = Buffer.from("image");
    readFile.mockResolvedValue(data);

    const name = await writeUploadedImage(data);
    const path = join(directory, name);
    expect(mkdir).toHaveBeenCalledWith(directory, { recursive: true });
    expect(writeFile).toHaveBeenCalledWith(path, data, { flag: "wx" });
    await expect(readUploadedImage(name)).resolves.toEqual(data);
    expect(readFile).toHaveBeenCalledWith(path);

    await removeUploadedImage(name);
    expect(unlink).toHaveBeenCalledWith(path);
  });

  it("does not open files with invalid names", async () => {
    await expect(readUploadedImage("../image.webp")).resolves.toBeNull();
    expect(readFile).not.toHaveBeenCalled();
  });

  it("propagates a filename collision without overwriting the file", async () => {
    const error = Object.assign(new Error("File exists"), { code: "EEXIST" });
    writeFile.mockRejectedValue(error);

    await expect(writeUploadedImage(Buffer.from("image"))).rejects.toBe(error);
    expect(writeFile).toHaveBeenCalledTimes(1);
  });

  it("treats a missing file differently from an unexpected filesystem error", async () => {
    const name = "00000000-0000-0000-0000-000000000000.webp";
    const error = Object.assign(new Error("Access denied"), { code: "EACCES" });
    readFile.mockRejectedValueOnce({ code: "ENOENT" }).mockRejectedValueOnce(error);

    await expect(readUploadedImage(name)).resolves.toBeNull();
    await expect(readUploadedImage(name)).rejects.toBe(error);
  });
});
