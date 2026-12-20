"use server"

import { Link } from "@/i18n/routing";
import DesktopNavbar from "./desktop-navbar";

export default async function Navbar() {
  
  return (
    <nav className="sticky top-0 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 z-50">
      <div className="max-w-7xl mx-auto px-2 sm:px-4">
        <div className="flex items-center justify-between h-[var(--social-header-height)]">
          <div className="flex items-center">
            <Link href="/" className="text-xl font-bold text-primary tracking-tight">
              Socially
            </Link>
          </div>

          <DesktopNavbar />
          {/* <MobileNavbar /> */}
        </div>
      </div>
    </nav>
  )
}
