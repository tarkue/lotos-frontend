import { AuthProvider } from "@/src/shared/api/context/auth-context";
import { TanstackQueryProvider } from "@/src/shared/context/tanstack";
import { UserProvider } from "@/src/shared/context/user-context";
import { Toaster } from "@/src/shared/ui/toast";
import { Footer } from "@/src/widgets/footer";
import { Header } from "@/src/widgets/header";
import { Metadata } from "next";
import { Montserrat } from "next/font/google";
import Head from "next/head";
import { ModalProvider } from "../shared/ui/modal";
import { HeaderLogoProvider } from "../shared/ui/logo/header";
import { SidebarProvider } from "../shared/ui/sidebar";
import "./globals.css";

const montserrat = Montserrat({
  variable: "--ui-font",
  subsets: ["latin", "cyrillic"],
});

export const metadata: Metadata = {
  title: "Лотос",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <>
      <html lang="ru">
        <TanstackQueryProvider>
          <AuthProvider>
            <Head>
              <title>Лотос</title>
            </Head>
            <body className={montserrat.variable}>
              <UserProvider>
                <ModalProvider>
                  <HeaderLogoProvider>
                    <Header />
                    <div className="pt-(--header-height)">
                      <SidebarProvider>
                        {children}
                        <Footer />
                      </SidebarProvider>
                    </div>
                  </HeaderLogoProvider>
                  <Toaster />
                </ModalProvider>
              </UserProvider>
            </body>
          </AuthProvider>
        </TanstackQueryProvider>
      </html>
    </>
  );
}
