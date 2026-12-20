"use client"

import { useState } from "react"
import type { FormEvent } from "react"
import { LoaderCircle } from "lucide-react"
import { useTranslations } from "next-intl"
import toast from "react-hot-toast"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { signUp } from "@/features/auth/actions"
import { signUpSchema } from "@/features/auth/signup.schema"

const fields = [
  { name: "name", label: "fullName", error: "requiredName", type: "text", autoComplete: "name" },
  { name: "email", label: "email", error: "invalidEmail", type: "email", autoComplete: "username" },
  { name: "password", label: "password", error: "passwordRequirements", type: "password", autoComplete: "new-password" },
  { name: "confirmPassword", label: "confirmPassword", error: "passwordMismatch", type: "password", autoComplete: "new-password" },
] as const

type Field = typeof fields[number]["name"]
type FieldError = typeof fields[number]["error"] | "registeredEmail"

export default function SignUpForm({ onSuccess, preview = false }: { onSuccess: () => void; preview?: boolean }) {
  const t = useTranslations("Auth")
  const [pending, setPending] = useState(false)
  const [errors, setErrors] = useState<Partial<Record<Field, FieldError>>>({})
  const [hasError, setHasError] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return

    const formData = new FormData(event.currentTarget)
    const name = String(formData.get("name") ?? "").trim()
    formData.set("name", name)
    const result = signUpSchema.safeParse({
      name,
      email: formData.get("email"),
      password: formData.get("password"),
      confirmPassword: formData.get("confirmPassword"),
    })
    setHasError(false)

    if (!result.success) {
      const fieldErrors = result.error.flatten().fieldErrors
      const messages: Partial<Record<Field, FieldError>> = {}
      for (const field of fields) {
        if (fieldErrors[field.name]) messages[field.name] = field.error
      }
      setErrors(messages)
      return
    }

    setErrors({})
    if (preview) {
      toast.success(t("previewRegistered"))
      onSuccess()
      return
    }
    setPending(true)
    try {
      const response = await signUp(formData)
      if (response.success) {
        toast.success(t("registerSuccess"))
        onSuccess()
      } else if (response.errors?.email) {
        setErrors({ email: "registeredEmail" })
      } else {
        setHasError(true)
      }
    } catch {
      setHasError(true)
    } finally {
      setPending(false)
    }
  }

  return (
    <>
      <h1 className="text-2xl font-extrabold tracking-tight">{t("registerTitle")}</h1>
      <p className="mb-6 mt-2 text-sm text-muted-foreground">{t("registerDescription")}</p>

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {fields.map(({ name, label, type, autoComplete }) => {
          const id = `signup-${name}`
          const error = errors[name]
          return (
            <div key={name} className="space-y-2">
              <Label htmlFor={id}>{t(label)}</Label>
              <Input id={id} name={name} type={type} autoComplete={autoComplete} required
                className="h-11 rounded-xl" aria-invalid={Boolean(error)}
                aria-describedby={error ? `${id}-error` : name === "password" ? "signup-password-hint" : undefined}
                onChange={() => {
                  if (error) setErrors((current) => ({ ...current, [name]: undefined }))
                }} />
              {error ? (
                <p id={`${id}-error`} role="alert" className="text-sm text-destructive">{t(error)}</p>
              ) : name === "password" && (
                <p id="signup-password-hint" className="text-xs text-muted-foreground">{t("passwordRequirements")}</p>
              )}
            </div>
          )
        })}

        {hasError && <p role="alert" className="text-sm text-destructive">{t("registerError")}</p>}
        <Button type="submit" disabled={pending}
          className="h-12 w-full rounded-xl bg-blue-700 font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-700">
          {pending && <LoaderCircle aria-hidden="true" className="animate-spin" />}
          {t(pending ? "registering" : "register")}
        </Button>
      </form>
    </>
  )
}
