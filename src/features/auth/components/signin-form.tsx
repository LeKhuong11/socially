"use client"

import { useState } from "react"
import type { FormEvent } from "react"
import { Eye, EyeOff, LoaderCircle, LockKeyhole, Mail } from "lucide-react"
import { useTranslations } from "next-intl"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAppContext } from "@/components/providers/auth-provider"
import { signIn } from "@/features/auth/actions"
import { signInSchema } from "@/features/auth/signin.schema"
import { useRouter } from "@/i18n/routing"

export default function SignInForm({ preview = false }: { preview?: boolean }) {
  const t = useTranslations("Auth")
  const router = useRouter()
  const { setUser } = useAppContext()
  const [pending, setPending] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [fieldErrors, setFieldErrors] = useState({ email: false, password: false })
  const [formError, setFormError] = useState<"invalidCredentials" | "signInError" | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return

    const formData = new FormData(event.currentTarget)
    const result = signInSchema.safeParse({ email: formData.get("email"), password: formData.get("password") })
    setFormError(null)
    if (!result.success) {
      const errors = result.error.flatten().fieldErrors
      setFieldErrors({ email: Boolean(errors.email), password: Boolean(errors.password) })
      return
    }

    setFieldErrors({ email: false, password: false })
    if (preview) {
      router.push("/demo")
      return
    }
    setPending(true)
    try {
      const response = await signIn(formData)
      if (!response.user) {
        setFormError(response.errors ? "invalidCredentials" : "signInError")
        return
      }

      const user = response.user
      setUser({ ...user, createdAt: new Date(user.createdAt), updatedAt: new Date(user.updatedAt) })
      router.replace("/")
      router.refresh()
    } catch {
      setFormError("signInError")
    } finally {
      setPending(false)
    }
  }

  return (
    <>
      <h1 className="text-2xl font-extrabold tracking-tight">{t("welcome")}</h1>
      <p className="mb-6 mt-2 text-sm text-muted-foreground">{t("signInDescription")}</p>

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email">{t("email")}</Label>
          <div className="relative">
            <Mail aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input id="email" name="email" type="email" autoComplete="username" required
              placeholder="email@example.com" className="h-11 rounded-xl pl-10"
              aria-invalid={fieldErrors.email} aria-describedby={fieldErrors.email ? "email-error" : undefined}
              onChange={() => setFieldErrors((errors) => ({ ...errors, email: false }))} />
          </div>
          {fieldErrors.email && <p id="email-error" role="alert" className="text-sm text-destructive">{t("invalidEmail")}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">{t("password")}</Label>
          <div className="relative">
            <LockKeyhole aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input id="password" name="password" type={showPassword ? "text" : "password"} autoComplete="current-password" required
              className="h-11 rounded-xl pl-10 pr-12"
              aria-invalid={fieldErrors.password} aria-describedby={fieldErrors.password ? "password-error" : undefined}
              onChange={() => setFieldErrors((errors) => ({ ...errors, password: false }))} />
            <Button type="button" variant="ghost" size="icon" aria-label={t("togglePassword")} aria-pressed={showPassword}
              onClick={() => setShowPassword((visible) => !visible)} className="absolute right-1 top-1 text-muted-foreground">
              {showPassword ? <EyeOff /> : <Eye />}
            </Button>
          </div>
          {fieldErrors.password && <p id="password-error" role="alert" className="text-sm text-destructive">{t("requiredPassword")}</p>}
        </div>

        {formError && <p role="alert" className="text-sm text-destructive">{t(formError)}</p>}
        <Button type="submit" className="h-12 w-full rounded-xl bg-blue-700 font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-700" disabled={pending}>
          {pending && <LoaderCircle aria-hidden="true" className="animate-spin" />}
          {t(pending ? "signingIn" : "Login")}
        </Button>
      </form>
    </>
  )
}
