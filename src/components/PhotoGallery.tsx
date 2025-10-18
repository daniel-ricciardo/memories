import { Card } from './ui/card';
import { motion } from 'motion/react';
import { ImageWithFallback } from './figma/ImageWithFallback';

interface PhotoGalleryProps {
  photos?: string[];
}

export function PhotoGallery({ photos }: PhotoGalleryProps) {
  const defaultPhotos = [
    // Add pictures from local storage
    '/public/images/photo1.jpg',
    '/public/images/photo2.jpg',
    '/public/images/photo3.jpg',
    '/public/images/photo4.jpg',
  ];

  const displayPhotos = photos || defaultPhotos;

  return (
    <div className="py-20 px-4 bg-gradient-to-b from-pink-50 to-purple-50">
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.6 }}
        className="max-w-6xl mx-auto"
      >
        <h2 className="text-center text-pink-600 mb-4">📸 Love Hanging Out With You</h2>
        <p className="text-center text-gray-600 mb-12 max-w-2xl mx-auto">
          I can't tell you how much I love traveling with you baby, thank you so much for Varkala!</p>
        <p className="text-center text-gray-600 mb-12 max-w-2xl mx-auto">
        I miss it already. Please lets go out again.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {displayPhotos.map((photo, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, scale: 0.8 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ delay: index * 0.1, duration: 0.5 }}
              whileHover={{ scale: 1.05, rotate: index % 2 === 0 ? 2 : -2 }}
              className="cursor-pointer"
            >
              <Card className="overflow-hidden border-4 border-pink-200 shadow-lg hover:shadow-2xl transition-shadow">
                <ImageWithFallback
                  src={photo}
                  alt={`Birthday memory ${index + 1}`}
                  className="w-full h-64 object-cover"
                />
              </Card>
            </motion.div>
          ))}
        </div>
      </motion.div>
    </div>
  );
}
