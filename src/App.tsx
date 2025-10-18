import { HeroSection } from './components/HeroSection';
import { PhotoGallery } from './components/PhotoGallery';
import { Footer } from './components/Footer';
import { Toaster } from './components/ui/sonner';

export default function App() {
  return (
    <div className="min-h-screen">
      <HeroSection />
      <PhotoGallery />
      <Footer />
      <Toaster />
    </div>
  );
}
