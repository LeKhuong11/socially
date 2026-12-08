"use client"

import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { LoaderCircle } from 'lucide-react'
import Link from 'next/link'
import React, { useState } from 'react'
import { signInSchema } from '@/features/auth/signin.schema'
import { signIn, signInWithGoogle } from "@/features/auth/actions";
import { useAppContext } from '@/components/providers/auth-provider'
import { useRouter } from 'next/navigation'
import type { SessionUser } from '@/components/providers/auth-provider'
import toast from 'react-hot-toast'
import GoogleButton from 'react-google-button'
import { signInWithPopup } from 'firebase/auth'
import { getFirebaseAuth, googleProvider } from '@/features/auth/firebase'

function SignIn() {
    const [processing, setProcessing] = useState(false);
    const [errors, setErrors] = useState<{ [key: string]: string[] }>({})
    const [clientErrors, setClientErrors] = useState<{ [key: string]: string[] }>({})
    const { setUser } = useAppContext();
    const router = useRouter();

    const handleSubmit = (formData: FormData) => {
        // Reset errors
        setClientErrors({})
        setProcessing(true)

        // Validate form data
        const result = signInSchema.safeParse({
            email: formData.get('email'),
            password: formData.get('password'),
        })

        if (!result.success) {
            const formattedErrors: { [key: string]: string[] } = {}
            result.error.errors.forEach((error) => {
                const path = error.path[0].toString()
                if (!formattedErrors[path]) {
                    formattedErrors[path] = []
                }
                formattedErrors[path].push(error.message)
            })

            setClientErrors(formattedErrors)
            setProcessing(false)
            return
        }

        signIn(formData)
            .then((serverResult) => {
                if (serverResult?.errors) {
                    setErrors(serverResult.errors)
                    return
                }
                if (serverResult.user) {
                    const user: SessionUser = {
                        id: serverResult.user.id,
                        email: serverResult.user.email,
                        username: serverResult.user.username,
                        firstName: serverResult.user.firstName, lastName: serverResult.user.lastName ?? null,
                        bio: serverResult.user.bio ?? null,
                        avatar: serverResult.user.avatar ?? null,
                        address: serverResult.user.address ?? null,
                        occupation: serverResult.user.occupation ?? null,
                        createdAt: new Date(serverResult.user.createdAt),
                        updatedAt: new Date(serverResult.user.updatedAt),
                    }
                    setUser(user.id ? user : null)
                } else {
                    toast.error(serverResult.message || "Sign in failed")
                    return
                }
                router.replace('/')
                        router.refresh()
                toast.success(serverResult.message || 'Sign in successfully!')

            }).catch(() => {
                toast.error("Sign in failed")
            }).finally(() => setProcessing(false))
    }

    const handleInputChange = (field: string, value: string) => {
        const result = signInSchema.safeParse({
            email: field === 'email' ? value : '',
            password: field === 'password' ? value : '',
        })

        if (!result.success) {
            const fieldError = result.error.errors.find((error) => error.path[0] === field)
            if (fieldError) {
                setClientErrors((prev) => ({
                    ...prev,
                    [field]: [fieldError.message],
                }))
            }
        } else {
            setClientErrors((prev) => ({
                ...prev,
                [field]: [],
            }))
        }
    }

    const handleGoogleSignIn = async () => {
        try {
            const result = await signInWithPopup(getFirebaseAuth(), googleProvider);
            const user = result.user;

            const formData = new FormData();
            formData.append("email", user.email || "");
            formData.append("username", user.email ? user.email.split('@')[0] : "");
            formData.append("name", user.displayName || "");
            formData.append("avatar", user.photoURL || "");

            signInWithGoogle(formData)
                .then((serverResult) => {
                    if (!serverResult?.success) {
                        setUser(null)
                        toast.error(serverResult.message || 'Server error!')
                    } else {
                        if (serverResult.user) {
                            const user: SessionUser = {
                                id: serverResult.user.id,
                                email: serverResult.user.email,
                                username: serverResult.user.username,
                                firstName: serverResult.user.firstName, lastName: serverResult.user.lastName ?? null,
                                bio: serverResult.user.bio ?? null,
                                avatar: serverResult.user.avatar ?? null,
                                address: serverResult.user.address ?? null,
                                occupation: serverResult.user.occupation ?? null,
                                createdAt: new Date(serverResult.user.createdAt),
                                updatedAt: new Date(serverResult.user.updatedAt),
                            }
                            setUser(user.id ? user : null)
                        }
                        router.replace('/')
                        router.refresh()
                        toast.success(serverResult.message || 'Sign in successfully!')
                    }
                })
                .catch((serverResult) => {
                    toast.error(serverResult.message || "Sign-in fail. Please try again!")
                });

        } catch (error) {
            console.error("Lỗi đăng nhập với Google:", error);
        }
    };

    return (
        <div className='grid grid-cols-1 lg:grid-cols-10 gap-6' >
            <div className="lg:col-span-6">
                <div className="logo flex justify-center py-5">
                    <Link href="/" className="text-3xl font-bold text-primary font-mono tracking-wider">
                        Socially
                    </Link>
                </div>
                <form className="flex flex-col gap-4" onSubmit={(e) => {
                    e.preventDefault()
                    const formData = new FormData(e.target as HTMLFormElement)
                    handleSubmit(formData)
                }}>
                    <div className="grid gap-6">
                        <div className="grid gap-2">
                            <Label htmlFor="email">Email address</Label>
                            <Input
                                id="email"
                                type="email"
                                name="email"
                                required
                                autoFocus
                                tabIndex={1}
                                autoComplete="email"
                                onChange={(e) => handleInputChange('email', e.target.value)}
                                placeholder="email@example.com"
                            />
                            {(clientErrors.email || errors.email)?.map((error) => (
                                <p key={error} className="mt-1 text-sm text-red-600">
                                    {error}
                                </p>
                            ))}
                        </div>

                        <div className="grid gap-2">
                            <div className="flex items-center">
                                <Label htmlFor="password">Password</Label>

                            </div>
                            <Input
                                id="password"
                                type="password"
                                name="password"
                                required
                                tabIndex={2}
                                autoComplete="current-password"
                                onChange={(e) => handleInputChange('password', e.target.value)}
                                placeholder="Password"
                            />
                            {(clientErrors.password || errors.password)?.map((error) => (
                                <p key={error} className="mt-1 text-sm text-red-600">
                                    {error}
                                </p>
                            ))}
                        </div>

                        <div className="flex items-center space-x-3">
                            <Checkbox
                                id="remember"
                                name="remember"
                                // checked={data.remember}
                                // onClick={() => setData('remember', !data.remember)}
                                tabIndex={3}
                            />
                            <Label htmlFor="remember">Remember me</Label>
                        </div>

                        <Button type="submit" className="mt-4 w-full" tabIndex={4} disabled={processing}>
                            {processing && <LoaderCircle className="h-4 w-4 animate-spin" />}
                            Log in
                        </Button>
                    </div>

                    <div className="text-muted-foreground text-center text-sm">
                        Don&apos;t have an account?{' '}
                        <Link href="/signup" tabIndex={5}>
                            Sign up
                        </Link>
                    </div>
                </form>

                <div className="relative my-6 flex items-center">
                    <div className="flex-grow border-t border-gray-300"></div>
                    <span className="mx-4 text-sm text-gray-500">Or</span>
                    <div className="flex-grow border-t border-gray-300"></div>
                </div>

                <div className="flex justify-center mt-5">
                    <GoogleButton onClick={handleGoogleSignIn} />
                </div>
            </div>
        </div>
    )
}

export default SignIn
