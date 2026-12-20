import React, { useState } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAppContext } from '@/components/providers/auth-provider';
import toast from 'react-hot-toast';
import { signIn as googleSignIn } from "next-auth/react";
import { signIn } from "@/features/auth/actions";
import { signInSchema } from '@/features/auth/signin.schema';
import { LoaderCircle } from 'lucide-react';
import GoogleButton from 'react-google-button';
import type { SessionUser } from '@/components/providers/auth-provider';
import { useRouter } from 'next/navigation';


function SignInModal({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [clientErrors, setClientErrors] = useState<{ [key: string]: string[] }>({});
  const { setUser } = useAppContext();
  const router = useRouter();


  const handleSubmit = (formData: FormData) => {
    setClientErrors({});
    setProcessing(true);

    const result = signInSchema.safeParse({
      email: formData.get("email"),
      password: formData.get("password"),
    });

    if (!result.success) {
      const formattedErrors: { [key: string]: string[] } = {};
      result.error.issues.forEach((error: import("zod").ZodIssue) => {
        const path = error.path[0];
        if (typeof path !== "string") return;
        if (!formattedErrors[path]) formattedErrors[path] = [];
        formattedErrors[path].push(error.message);
      });

      setClientErrors(formattedErrors);
      setProcessing(false);
      return;
    }

    signIn(formData)
      .then((serverResult) => {

        if (serverResult.user) {
          const user = {
            id: serverResult.user.id,
            email: serverResult.user.email,
            username: serverResult.user.username,
            firstName: serverResult.user.firstName, lastName: serverResult.user.lastName ?? null,
            bio: serverResult.user.bio ?? null,
            avatarUrl: serverResult.user.avatarUrl ?? null,


            createdAt: new Date(serverResult.user.createdAt),
            updatedAt: new Date(serverResult.user.updatedAt),
          };
          setUser(user);
          setOpen(false);
          router.refresh();
        } else {
          setClientErrors(serverResult.errors || {});
          toast.error(serverResult.message || "Sign in failed");
          return;
        }
        toast.success(serverResult.message || "Sign in successfully!");
      })
      .catch(() => {
        toast.error("Sign in failed");
      }).finally(() => setProcessing(false));
  };

  const handleGoogleSignIn = () => googleSignIn("google");

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {children}
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            <div className="text-center py-2">Sign in</div>
          </DialogTitle>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            const formData = new FormData(e.target as HTMLFormElement);
            handleSubmit(formData);
          }}
        >
          <div className="grid gap-2">
            <Label htmlFor="email">Email address</Label>
            <Input
              id="email"
              type="email"
              name="email"
              required
              autoFocus
              autoComplete="email"
              placeholder="email@example.com"
            />
            {clientErrors.email?.map((error) => (
              <p key={error} className="text-sm text-red-600">
                {error}
              </p>
            ))}
          </div>

          <div className="grid gap-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              name="password"
              required
              autoComplete="current-password"
              placeholder="Password"
            />
            {clientErrors.password?.map((error) => (
              <p key={error} className="text-sm text-red-600">
                {error}
              </p>
            ))}
          </div>

          <Button type="submit" className="w-full" disabled={processing}>
            {processing && <LoaderCircle className="h-4 w-4 animate-spin" />}
            Log in
          </Button>
        </form>
        <div className="relative my-3 flex items-center">
          <div className="flex-grow border-t border-gray-300"></div>
          <span className="mx-4 text-sm text-gray-500">Or</span>
          <div className="flex-grow border-t border-gray-300"></div>
        </div>

        <div className="flex justify-center">
          <GoogleButton onClick={handleGoogleSignIn} />
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default SignInModal
