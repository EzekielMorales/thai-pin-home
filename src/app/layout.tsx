import type { Metadata } from "next";
import { Sarabun } from "next/font/google";
import "leaflet/dist/leaflet.css";
import "./globals.css";
import DemoRoleToolbar from "@/components/DemoRoleToolbar";

const sarabunFont = Sarabun({
  subsets: ["thai", "latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
  variable: "--font-sarabun",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Thai Pin Home | แผนที่ปักหมุดหาหอพัก บ้านเช่า ที่พักทั่วไทย",
  description:
    "ค้นหาหอพัก อพาร์ทเม้นท์ บ้านเช่า คอนโด รอบตัวคุณหรือทั่วประเทศไทยบนแผนที่ OpenStreetMap โทรคุยกับเจ้าของได้โดยตรง",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th" className={sarabunFont.variable}>
      <body className={`${sarabunFont.className} font-sans antialiased`}>
        {children}
        <DemoRoleToolbar />
      </body>
    </html>
  );
}
