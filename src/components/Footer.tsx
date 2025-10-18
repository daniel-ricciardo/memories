import { motion } from 'motion/react';
import { Heart } from 'lucide-react';

export function Footer() {
  return (
    <footer className="py-12 px-4 bg-gradient-to-br from-pink-600 via-purple-600 to-pink-600">
      <div className="max-w-4xl mx-auto text-center">
        <motion.div
          animate={{ scale: [1, 1.1, 1] }}
          transition={{ duration: 2, repeat: Infinity }}
          className="mb-6"
        >
          <Heart className="w-12 h-12 mx-auto text-white fill-white" />
        </motion.div>

        <h3 className="text-white mb-4">Wishing You the Happiest Birthday Ever!</h3>
        

        <div className="pt-6 border-t border-white/20">
          <p className="text-white/80 text-sm">
            Made with 💖
          </p>
        </div>
      </div>
    </footer>
  );
}
