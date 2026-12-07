"use server"

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { getDbUserId } from "./user.action";

export async function getProfileByUsername(username: string) {
    try {
      const user = await prisma.user.findUnique({
        where: { username: username },
        select: {
          id: true,
          fristName: true, lastName: true,
          username: true,
          bio: true,
          avatar: true,
          address: true,
          occupation: true,
          createdAt: true,
          _count: {
            select: {
              followers: true,
              following: true,
              posts: true,
            },
          },
        },
      });
  
      return user;
    } catch (error) {
      console.error("Error fetching profile:", error);
      throw new Error("Failed to fetch profile");
    }
}

export async function getPostsByUserId(userId: string) {
    try {
        const posts = await prisma.post.findMany({
            where: {
                authorId: userId,
            },
            include: {
                media: { orderBy: { position: "asc" } },
                author: {
                        select: {
                        id: true,
                        fristName: true, lastName: true,
                        username: true,
                        avatar: true,
                        },
                },
                comments: {
                    include: {
                author: {
                            select: {
                                id: true,
                                fristName: true, lastName: true,
                                username: true,
                                avatar: true,
                            },
                        },
                    },
                    orderBy: {
                        createdAt: "asc",
                    },
                },
                reactions: {
                    select: {
                        userId: true,
                    },
                },
                _count: {
                    select: {
                        reactions: true,
                        comments: true,
                    },
                },
                },
                orderBy: {
                    createdAt: "desc",
                },
            }
        );
  
        return posts;
    } catch (error) {
      console.error("Error fetching user posts:", error);
      throw new Error("Failed to fetch user posts");
    }
}

export async function getUserLikedPosts(userId: string) {
    try {
        const likedPosts = await prisma.post.findMany({
            where: {
                reactions: {
                    some: {
                        userId,
                    },
                },
            },
            include: {
                media: { orderBy: { position: "asc" } },
                author: {
                    select: {
                        id: true,
                        fristName: true, lastName: true,
                        username: true,
                        avatar: true,
                    },
                },
                comments: {
                    include: {
                author: {
                        select: {
                            id: true,
                            fristName: true, lastName: true,
                            username: true,
                            avatar: true,
                        },
                    },
                    },
                    orderBy: {
                        createdAt: "asc",
                    },
                },
                reactions: {
                    select: {
                        userId: true,
                    },
                },
                _count: {
                    select: {
                        reactions: true,
                        comments: true,
                    },
                },
            },
            orderBy: {
                createdAt: "desc",
            },
        });
  
        return likedPosts;
    } catch (error) {
        console.error("Error fetching liked posts:", error);
        throw new Error("Failed to fetch liked posts");
    }
}


export async function updateProfile(formData: FormData) { 
    try {
        const userId = await getDbUserId();
        if (!userId) throw new Error("Unauthorized");

        const name = formData.get("fristName") as string;
        const bio = formData.get("bio") as string;
        const address = formData.get("address") as string;
        const occupation = formData.get("occupation") as string;

        const user = await prisma.user.update({
            where: { id: userId },
            data: {
                fristName: name,
                lastName: formData.get("lastName") as string,
                bio,
                address,
                occupation,
            },
        });

        revalidatePath("/profile");
        return { success: true, user };
    } catch (error) {
        console.error("Error updating profile:", error);
        return { success: false, error: "Failed to update profile" };
    }
}

export async function isFollowing(userId: string) {
    try {
        const currentUserId = await getDbUserId();
        if (!currentUserId) return false;
    
        const follow = await prisma.follows.findUnique({
            where: {
            followerId_followingId: {
                followerId: currentUserId,
                followingId: userId,
            },
            },
        });
    
        return !!follow;
    } catch (error) {
        console.error("Error checking follow status:", error);
        return false;
    }
}