import type { Metadata } from "next";
import SurveyForm from "@/components/SurveyForm";

export const metadata: Metadata = {
  title: "Хэрэглээний дараах асуумж · Сонор",
  description: "Сонорыг ашигласны дараах 2 минутын асуумж — байршил судлахад зарцуулах цагийг хэр хэмнэсэн бэ?",
  robots: { index: false, follow: false },
};

export default function SurveyPage() {
  return <SurveyForm />;
}
