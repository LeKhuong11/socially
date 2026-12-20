"use server"

import { prisma } from "@/server/db";
import { revalidatePath } from "next/cache";
import { getDbUserId } from "@/server/auth";


export async function updateProfile(formData: FormData) { 
    try {
        const userId = await getDbUserId();
        if (!userId) throw new Error("Unauthorized");

        const name = formData.get("firstName") as string;
        const bio = formData.get("bio") as string;
        const address = formData.get("address") as string;
        const occupation = formData.get("occupation") as string;

        await prisma.user.update({
            where: { id: userId },
            data: {
                firstName: name,
                lastName: formData.get("lastName") as string,
                bio,
                profile: { upsert: { create: { currentCity: address, workplace: occupation }, update: { currentCity: address, workplace: occupation } } },
            },
        });

        revalidatePath("/[locale]", "layout");
        return { success: true };
    } catch (error) {
        console.error("Error updating profile:", error);
        return { success: false, error: "Failed to update profile" };
    }
}
