import { getPublicProduct } from '@/lib/products';
import AnnouncementBar from '../components/AnnouncementBar';
import Navbar from '../components/Navbar';
import Hero from '../components/Hero';
import ProductDetailSections from '../components/ProductDetailSections';
import Footer from '../components/Footer';
import CartDrawer from '../components/CartDrawer';
import ProductTracker from '../components/ProductTracker';

export const dynamic = 'force-dynamic';

export default async function ProductPage() {
  const product = await getPublicProduct();

  return (
    <>
      <ProductTracker product={product} />
      <AnnouncementBar />
      <Navbar />
      <main>
        <Hero product={product} />
        <ProductDetailSections />
      </main>
      <Footer />
      <CartDrawer />
    </>
  );
}
