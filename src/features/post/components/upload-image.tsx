"use client";

import { UploadDropzone } from "@/features/post/uploadthing";
import { XIcon } from "lucide-react";

export type UploadedImage = { url: string; mimeType: string; sizeBytes: number };

interface ImageUploadProps {
    onUpload: (image: UploadedImage | null) => void;
    value: UploadedImage | null;
    endpoint: "imageUploader";
}

function UploadImage({ endpoint, onUpload, value }: ImageUploadProps) {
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
    <UploadDropzone
      endpoint={endpoint}
      onClientUploadComplete={(res) => {
        const file = res[0];
        if (file) onUpload({ url: file.url, mimeType: file.type, sizeBytes: file.size });
      }}
      onUploadError={(error: Error) => {
        console.log(error);
      }}
    />
  );
}
export default UploadImage;
