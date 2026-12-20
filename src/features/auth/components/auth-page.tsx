"use client"

import { useState } from "react"
import { useSearchParams } from "next/navigation"
import { useLocale, useTranslations } from "next-intl"
import { signIn as googleSignIn } from "next-auth/react"
import { LoaderCircle, MessageCircle, UserRoundPlus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import LocaleSwitcher from "@/components/layout/local-switcher"
import { ModeToggle } from "@/components/layout/mode-toggle"
import { getPathname, Link, useRouter } from "@/i18n/routing"
import SignInForm from "./signin-form"
import SignUpForm from "./signup-form"

export default function AuthPage({ preview = false }: { preview?: boolean } = {}) {
  const t = useTranslations("Auth")
  const locale = useLocale()
  const router = useRouter()
  const searchParams = useSearchParams()
  const tab = searchParams.get("tab") === "signup" ? "signup" : "signin"
  const [isGooglePending, setIsGooglePending] = useState(false)
  const [googleError, setGoogleError] = useState(false)

  function selectTab(value: string, replace = false) {
    const url = new URL(window.location.href)
    if (value === "signup") url.searchParams.set("tab", "signup")
    else url.searchParams.delete("tab")
    if (replace) window.history.replaceState(null, "", url)
    else window.history.pushState(null, "", url)
    setGoogleError(false)
  }

  async function handleGoogleSignIn() {
    if (isGooglePending) return
    if (preview) {
      router.push("/demo")
      return
    }

    setGoogleError(false)
    setIsGooglePending(true)
    try {
      await googleSignIn("google", { callbackUrl: getPathname({ locale, href: "/" }) })
    } catch {
      setGoogleError(true)
    } finally {
      setIsGooglePending(false)
    }
  }

  const logoClass = "w-fit font-mono text-3xl font-bold tracking-wider"

  return (
    <div className="grid min-h-dvh min-[901px]:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <section className="relative hidden flex-col overflow-hidden bg-blue-700 p-8 text-white min-[901px]:flex xl:p-14">
        <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,#3d9bff,transparent_55%),radial-gradient(ellipse_at_bottom_right,#6857ee,transparent_60%),linear-gradient(135deg,#0863cf,#2346ac)] dark:brightness-75" />
        <div aria-hidden="true" className="absolute -right-24 -top-32 size-96 rounded-full bg-white/10" />
        <div aria-hidden="true" className="absolute -bottom-24 -left-20 size-72 rounded-full bg-white/10" />
        <Link href={preview ? "/demo" : "/"} className={`${logoClass} relative`}>Socially</Link>
        <div className="relative my-auto w-full max-w-lg py-12">
          <h2 className="text-balance text-3xl font-extrabold leading-tight xl:text-4xl">{t("heroTitle")}</h2>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-white/90 xl:text-base">{t("heroDescription")}</p>
          <div aria-hidden="true" className="relative mt-9 h-52 max-w-md">
            <div className="absolute left-0 top-0 w-3/5 rounded-xl bg-card p-4 text-card-foreground shadow-xl">
              <div className="flex items-center gap-3">
                <div className="size-9 shrink-0 rounded-full bg-amber-400" />
                <div className="w-1/2 space-y-2">
                  <div className="h-2 rounded-full bg-muted-foreground/35" />
                  <div className="h-2 w-2/3 rounded-full bg-muted" />
                </div>
              </div>
              <div className="mt-3 h-16 rounded-lg bg-gradient-to-br from-amber-200 to-orange-400 dark:from-amber-700 dark:to-orange-600" />
              <MessageCircle className="mt-3 size-4 text-muted-foreground" />
            </div>
            <div className="absolute right-0 top-28 flex w-1/2 items-center gap-3 rounded-xl bg-card p-4 shadow-xl">
              <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-violet-500/15 text-violet-600 dark:text-violet-300">
                <UserRoundPlus className="size-5" />
              </div>
              <div className="w-full space-y-2">
                <div className="h-2 rounded-full bg-muted-foreground/35" />
                <div className="h-2 w-2/3 rounded-full bg-muted" />
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="relative flex min-w-0 flex-col items-center justify-center bg-gradient-to-br from-blue-50 to-muted/50 px-4 pb-8 pt-20 dark:from-blue-950/30 dark:to-background sm:px-6">
        <div className="absolute right-4 top-4 flex items-center gap-2 sm:right-6">
          <LocaleSwitcher defaultValue={locale} label={t("language")} query={tab === "signup" ? { tab } : undefined} />
          <ModeToggle label={t("theme")} />
        </div>
        <div className="w-full max-w-[430px] rounded-2xl border bg-card p-5 text-card-foreground shadow-xl shadow-blue-950/5 dark:shadow-black/25 sm:p-8">
          <Link href={preview ? "/demo" : "/"} className={`${logoClass} mx-auto mb-6 block text-primary min-[901px]:hidden`}>Socially</Link>
          {preview && <p className="mb-4 rounded-lg bg-muted p-2.5 text-xs text-muted-foreground">{t("previewHint")}</p>}
          <Tabs value={tab} onValueChange={selectTab} activationMode="manual">
            <TabsList aria-label={t("account")} className="mb-6 grid h-auto grid-cols-2 rounded-xl">
              <TabsTrigger value="signin" className="rounded-lg py-2.5 font-semibold data-[state=active]:text-blue-700 dark:data-[state=active]:text-blue-300">{t("Login")}</TabsTrigger>
              <TabsTrigger value="signup" className="rounded-lg py-2.5 font-semibold data-[state=active]:text-blue-700 dark:data-[state=active]:text-blue-300">{t("register")}</TabsTrigger>
            </TabsList>
            <TabsContent value="signin" className="mt-0">
              <SignInForm preview={preview} />
            </TabsContent>
            <TabsContent value="signup" className="mt-0">
              <SignUpForm preview={preview} onSuccess={() => selectTab("signin", true)} />
            </TabsContent>
          </Tabs>

          <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">
            {t("continueWith")}
          </div>
          <Button type="button" variant="outline" className="h-11 w-full gap-2 rounded-xl" onClick={handleGoogleSignIn} disabled={isGooglePending}>
            {isGooglePending ? <LoaderCircle aria-hidden="true" className="animate-spin" /> : (
              <svg aria-hidden="true" width="18" height="18" viewBox="0 0 48 48">
                <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z"/>
                <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
                <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/>
                <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z"/>
              </svg>
            )}
            {t("google")}
          </Button>
          {googleError && <p role="alert" className="mt-2 text-sm text-destructive">{t("googleError")}</p>}
          <p className="mt-6 text-center text-sm text-muted-foreground">
            {t(tab === "signin" ? "noAccount" : "alreadyRegistered")}{" "}
            <button type="button" onClick={() => selectTab(tab === "signin" ? "signup" : "signin")}
              className="rounded font-semibold text-blue-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:text-blue-300">
              {t(tab === "signin" ? "register" : "Login")}
            </button>
          </p>
        </div>
      </section>
    </div>
  )
}
