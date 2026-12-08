"use server"

import { prisma } from "@/server/db";
import { revalidatePath } from "next/cache";
import { getDbUserId } from "@/server/auth";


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