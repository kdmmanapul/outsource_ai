import type { Metadata } from "next";
import "./styles.css";
export const metadata: Metadata = {
  title: "OutreachAI · Kodastra",
  description: "Private acquisition operations",
  robots: { index: false, follow: false },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
