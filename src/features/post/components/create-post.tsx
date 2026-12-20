'use client'

import React, { useState } from 'react'
import { Card, CardContent } from '@/components/ui/card';
import Image from "next/image";
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { ImageIcon, Loader2Icon, Pencil, SendIcon } from 'lucide-react';
import { createPost } from "@/features/post/actions";
import toast from "react-hot-toast";
import { useTranslations } from 'next-intl';
import UploadImage, { type UploadedImage } from '@/features/post/components/upload-image';
import { useAppContext } from '@/components/providers/auth-provider';

function CreatePost({ onPreviewPost, previewImage }: {
    onPreviewPost?: (content: string, image?: string) => void;
    previewImage?: string;
} = {}) {
    const { user } = useAppContext();
    const [ content, setContent ] = useState("");
    const [ image, setImage ] = useState<UploadedImage | null>(null);
    const [ isPosting, setIsPosting ] = useState(false);
    const [showImageUpload, setShowImageUpload] = useState(false);

    const t = useTranslations('Home');
    const demo = useTranslations("Demo");

    const handleSubmit = async () => {
        if (isPosting || (!content.trim() && !image)) return;
        if (onPreviewPost) {
            onPreviewPost(content.trim(), image?.url);
            setContent("");
            setImage(null);
            return;
        }
    
        setIsPosting(true);
        try {
            const result = await createPost(content, image?.id ?? null);
            if (result?.success) {
                // reset the form
                setContent("");
                setImage(null);
                setShowImageUpload(false);
        
                toast.success(t("postCreated"));
            } else {
                toast.error(t("postError"));
            }
        } catch (error) {
          console.error("Failed to create post:", error);
          toast.error(t("postError"));
        } finally {
          setIsPosting(false);
        }
      };

    return (
        <Card className="mb-4 rounded-xl shadow-sm">
            <CardContent className="p-4 sm:p-5">
                <div className='space-y-4'>
                    <label htmlFor="create-post-content" className="flex items-center gap-2 font-semibold">
                        <Pencil className="size-4 text-blue-600 dark:text-blue-300" />{t("createPost")}
                    </label>
                    <div className="flex items-start gap-3 rounded-lg border p-2.5">
                        <Image src={user?.avatarUrl || "/images/avatar-default.jpg"} alt="" width={32} height={32}
                            unoptimized={Boolean(user?.avatarUrl && !user.avatarUrl.startsWith("/images/"))} className="size-8 shrink-0 rounded-full object-cover" />
                        <Textarea 
                            id="create-post-content"
                            placeholder={t('createPostPlaceholder')}
                            className="min-h-[80px] resize-none border-none p-1 text-sm shadow-none"
                            value={content}
                            onChange={(e) => setContent(e.target.value)}
                            disabled={isPosting}
                        />
                    </div>

                    {onPreviewPost && image && (
                        <Image src={image.url} alt={demo("samplePhoto")} width={160} height={120} className="h-24 w-36 rounded-lg object-cover" />
                    )}
                    {!onPreviewPost && (showImageUpload || image) && (
                        <div className="border rounded-lg p-4">
                            <UploadImage
                                onUpload={(url) => {
                                    setImage(url);
                                    if (!url) setShowImageUpload(false);
                                }}
                                value={image}
                            />
                        </div>
                    )}

                    <div className="flex items-center justify-between border-t pt-4">
                        <div className="flex space-x-2">
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="text-muted-foreground hover:text-primary"
                            onClick={() => {
                                if (onPreviewPost && previewImage) setImage(image ? null : { id: "demo-image", url: previewImage });
                                else setShowImageUpload(!showImageUpload);
                            }}
                            disabled={isPosting}
                        >
                            <ImageIcon className="size-4 mr-2" />
                            {onPreviewPost ? demo(image ? "removePhoto" : "samplePhoto") : t('photo')}
                        </Button>
                        </div>
                        <Button
                        className="flex items-center"
                        onClick={handleSubmit}
                        disabled={(!content.trim() && !image) || isPosting}
                        >
                        {isPosting ? (
                            <>
                                <Loader2Icon className="size-4 mr-2 animate-spin" />
                                {t('Posting')}...
                            </>
                        ) : (
                            <>
                                <SendIcon className="size-4 mr-2" />
                                {t('post')}
                            </>
                        )}
                        </Button>
                    </div>
                </div>
            </CardContent>
        </Card>
    )
}

export default CreatePost
