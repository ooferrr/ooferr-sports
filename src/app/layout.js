import "./globals.css";
import Link from "next/link";
import Header from "@/components/Header";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Ooferr Sports",
  description: "Leagues, live scores, news and Sports+ broadcasts from Ooferr Sports.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <Header />
        <main>{children}</main>
        <footer className="dk ft">
          <img src="/logo-white.png" alt="Ooferr Sports" height="36" />
          <nav aria-label="Legal" className="fnav">
            <Link href="/privacy">Privacy Policy</Link>
            <Link href="/terms">Terms of Service</Link>
          </nav>
          <p className="mu">© 2026 dingus Media Corp &amp; Ooferr Sports - All Rights Reserved.</p>
        </footer>
      </body>
    </html>
  );
}
