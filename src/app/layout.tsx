import localFont from "next/font/local";
import { AppProvider } from "@/components/providers/auth-provider";
import "./globals.css";
import { getUserFromToken } from "@/server/auth";
 
const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
});
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  weight: "100 900",
});

async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const user = await getUserFromToken();
  return <AppProvider initialUser={user}>
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable}`} suppressHydrationWarning>
    <head>
          <link rel="icon" href="/images/logo.jpg" />
          <meta name="viewport" content="width=device-width, initial-scale=1.0" />
          <meta name="description" content="Socially - A place to connect and share your moments." />
          <meta name="keywords" content="Social media, Social network, connect, share" />
          <meta name="author" content="Khuong" />
          
          <meta property="og:title" content="Socially" />
          <meta property="og:description" content="A place to connect and share your moments." />
          <meta property="og:image" content="/images/logo.jpg" />
          <meta property="og:type" content="website" />
          
          <title>Socially</title>
        </head>
      <body className="antialiased">
        {children}
      </body>
    </html>
  </AppProvider>;
}

export default RootLayout
