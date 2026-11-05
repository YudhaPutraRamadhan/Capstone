import LandingHero from "@/components/landing/LandingHero";
import LandingIntro from "@/components/landing/LandingIntro";
import HighlightGrid from "@/components/landing/HighlightGrid";
import NewsSection from "@/components/landing/NewsSection";
import FeedbackSection from "@/components/landing/FeedbackSection";

/**
 * Halaman landing publik (tidak memerlukan sesi).
 *
 * Menampilkan profil sistem, paket strategis, warta proyek, dan formulir
 * aspirasi masyarakat sebelum pengguna masuk ke aplikasi arsip.
 */
export default function LandingPage() {
  return (
    <>
      <LandingHero />
      <LandingIntro />
      <HighlightGrid />
      <NewsSection />
      <FeedbackSection />
    </>
  );
}
