"use client";

import { useState } from "react";
import { IMAGE_TYPES, MAX_IMAGE_BYTES } from "@/features/post/image-upload";
import { XIcon } from "lucide-react";

export type UploadedImage = { id: string; url: string };

interface ImageUploadProps {
    onUpload: (image: UploadedImage | null) => void;
    value: UploadedImage | null;
}

function UploadImage({ onUpload, value }: ImageUploadProps) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  async function upload(file: File) {
    setError("");
    if (!IMAGE_TYPES.includes(file.type) || file.size > MAX_IMAGE_BYTES) {
      setError("Choose a JPEG, PNG or WebP image up to 4 MB.");
      return;
    }
    setUploading(true);
    try {
      const response = await fetch("/api/upload", { method: "POST", body: file });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      onUpload(result);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  if (value) {
    return (
      <div className="relative size-40">
        <img src={value.url} alt="Upload" className="rounded-md size-36 object-cover" />
        <button
          onClick={() => onUpload(null)}
          className="absolute top-0 right-0 p-1 bg-red-500 rounded-full shadow-sm"
          type="button"
        >
          <XIcon className="h-4 w-4 text-white" />
        </button>
      </div>
    );
  }
  
  return (
    <div className="space-y-2">
      <label className="block text-sm">JPEG, PNG or WebP, up to 4 MB
        <input className="block mt-2" type="file" accept={IMAGE_TYPES.join(",")} disabled={uploading}
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (file) void upload(file);
          }} />
      </label>
      {uploading && <p role="status">Uploading?</p>}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
export default UploadImage;
