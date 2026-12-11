import { getPublicProduct } from '@/lib/products';
import AnnouncementBar from './components/AnnouncementBar';
import Navbar from './components/Navbar';
import HomeHero from './components/HomeHero';
import TrustBadges from './components/TrustBadges';
import Benefits from './components/Benefits';
import VideoSection from './components/VideoSection';
import Reviews from './components/Reviews';
import FAQ from './components/FAQ';
import FinalCTA from './components/FinalCTA';
import Footer from './components/Footer';
import CartDrawer from './components/CartDrawer';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const product = await getPublicProduct();

  return (
    <>
      <AnnouncementBar />
      <Navbar />
      <main>
        <HomeHero product={product} />
        <TrustBadges />
        <VideoSection />
        <Benefits />
        <Reviews />
        <FAQ />
        <FinalCTA product={product} isProductPage={false} />
      </main>
      <Footer />
      <CartDrawer />
    </>
  );
}
