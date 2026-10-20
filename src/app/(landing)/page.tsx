import LandingHero from "@/components/landing/LandingHero";
import LandingIntro from "@/components/landing/LandingIntro";
import StatsStrip from "@/components/landing/StatsStrip";
import HighlightGrid from "@/components/landing/HighlightGrid";
import CapabilitySection from "@/components/landing/CapabilitySection";
import NewsSection from "@/components/landing/NewsSection";

/**
 * Halaman landing publik (tidak memerlukan sesi).
 *
 * Menampilkan profil singkat sistem sebelum pengguna masuk ke aplikasi
 * arsip. Seluruh bagian halaman disusun pada file komponen terpisah agar
 * mudah dipelihara.
 */
export default function LandingPage() {
  return (
    <>
      <LandingHero />
      <LandingIntro />
      <StatsStrip />
      <HighlightGrid />
      <CapabilitySection />
      <NewsSection />
    </>
  );
}
