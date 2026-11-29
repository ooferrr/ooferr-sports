import "./globals.css";
import { Bricolage_Grotesque } from "next/font/google";
import Header from "@/components/Header";

const font = Bricolage_Grotesque({ subsets: ["latin"], display: "swap" });
export const dynamic = "force-dynamic";
export const metadata = { title: "Ooferr Sports", description: "Leagues, live scores, news and Plus broadcasts from Ooferr Sports." };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className={font.className}>
        <Header />
        <main>{children}</main>
        <footer className="dk ft">
          <img src="/logo-white.png" alt="Ooferr Sports" height="36" />
          <p className="mu">Ooferr Sports</p>
        </footer>
      </body>
    </html>
  );
}
