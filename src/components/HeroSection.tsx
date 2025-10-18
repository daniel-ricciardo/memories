import { motion } from 'motion/react';
import { PartyPopper } from 'lucide-react';

export function HeroSection() {
  const confettiColors = ['#ff69b4', '#ffc0cb', '#ff1493', '#ffb6c1', '#ff69b4', '#ffd700', '#ff6347'];

  return (
    <div className="relative min-h-screen flex items-center justify-center overflow-hidden bg-gradient-to-br from-pink-300 via-purple-300 to-pink-400">
      {/* Animated confetti */}
      {[...Array(30)].map((_, i) => (
        <motion.div
          key={i}
          className="absolute w-3 h-3 rounded-full"
          style={{
            backgroundColor: confettiColors[i % confettiColors.length],
            left: `${Math.random() * 100}%`,
            top: `-10%`,
          }}
          animate={{
            y: ['0vh', '110vh'],
            rotate: [0, 360],
            x: [0, Math.random() * 100 - 50],
          }}
          transition={{
            duration: Math.random() * 3 + 3,
            repeat: Infinity,
            delay: Math.random() * 2,
            ease: 'linear',
          }}
        />
      ))}

      {/* Main content */}
      <div className="relative z-10 text-center px-4">
        {/* Assets at the top */}
        <div className="flex flex-col items-center justify-center mb-8">
          <motion.div
            initial={{ scale: 0, rotate: -180 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ duration: 0.8, type: 'spring', bounce: 0.5 }}
          >
            <PartyPopper className="w-20 h-20 mx-auto mb-2 text-white" />
          </motion.div>
          <motion.h1
            className="text-white mb-2 text-4xl font-bold"
            initial={{ opacity: 0, y: -50 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.8 }}
          >
            Happy Birthday! 🎉
          </motion.h1>
        </div>

        <motion.div
          className="flex gap-4 justify-center flex-wrap"
          initial={{ opacity: 0, y: 50 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.9, duration: 0.8 }}
        >
          {/* Additional content can go here */}
        </motion.div>
      </div>
    </div>
  );
}
