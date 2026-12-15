import type { Metadata } from "next";
import AdminFeedback from "@/components/AdminFeedback";

export const metadata: Metadata = {
  title: "Санал хүсэлт — Админ · Сонор",
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return <AdminFeedback />;
}
