"use server"

import { getUserById } from "@/features/user/server/queries";
import { createCookie } from "@/server/auth";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/routing";

import { prisma } from "@/server/db";
import bcrypt from 'bcryptjs'
import { signInSchema } from "@/features/auth/signin.schema";
import { signUpSchema } from "@/features/auth/signup.schema";



export async function signOut() {
  const [cookieStore, locale] = await Promise.all([cookies(), getLocale()]);

  cookieStore.delete("access_token");
  cookieStore.delete("refresh_token");

  revalidatePath("/[locale]", "layout");
  redirect({ href: "/", locale });
}

export async function signIn(formData: FormData) {
  try {
    const validatedFields = signInSchema.safeParse({
      email: formData.get('email'),
      password: formData.get('password'),
    })

    if (!validatedFields.success) {
      return {
        errors: validatedFields.error.flatten().fieldErrors,
      }
    }

    const { email, password } = validatedFields.data

    const user = await prisma.user.findUnique({
      where: { email }
    });

    if (!user)
      return {
        errors: {
          email: ['Your email is not in the system!'],
        },
      }

    const isPasswordCorrect = user.password && await bcrypt.compare(password, user.password);
    if (!isPasswordCorrect)
      return {
        errors: {
          email: ['Wrong password!'],
        },
      }

    await createCookie(user.id);
    return {
      success: true,
      user: await getUserById(user.id),
      message: "Sign in successfully!",
    };
  } catch (error) {
    console.log(error);
    return { success: false, error: "Failed to sign in" };
  }
}

export async function signUp(formData: FormData) {
  try {
    const validatedFields = signUpSchema.safeParse({
      name: formData.get('name'),
      email: formData.get('email'),
      password: formData.get('password'),
      confirmPassword: formData.get('confirmPassword'),
    })

    // Return errors if there are any
    if (!validatedFields.success) {
      return {
        errors: validatedFields.error.flatten().fieldErrors,
      }
    }

    const { name, email, password } = validatedFields.data

    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email },
    })

    if (existingUser) {
      return {
        errors: {
          email: ['User with this email already exists'],
        },
      }
    }

    // Hash password and create user
    const passwordHash = await bcrypt.hash(password, 10)
    await prisma.user.create({
      data: {
        firstName: name.trim().split(/\s+/)[0],
          lastName: name.trim().split(/\s+/).slice(1).join(" "),
        email,
        password: passwordHash,
        username: email.split('@')[0],
      },
    })

    return {
      success: true,
      message: "Sign up successfully!",
    };
  } catch (error) {
    console.log(error);
    return { success: false, message: "Sign-up fail. Please try again 123123!", error: "Failed to sign up" };
  }
}
