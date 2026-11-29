import "./globals.css";
import Header from "@/components/Header";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Ooferr Sports",
  description: "Leagues, live scores, news and Plus broadcasts from Ooferr Sports.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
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
