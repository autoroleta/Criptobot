import { useState, useEffect, useCallback, useRef } from 'react';

interface UseExitIntentOptions {
  threshold?: number;
  delay?: number;
  scrollThreshold?: number; // Minimum scroll up distance to trigger on mobile
  scrollSpeed?: number; // Minimum scroll speed to trigger on mobile
}

export function useExitIntent(options: UseExitIntentOptions = {}) {
  const { 
    threshold = 10, 
    delay = 3000, 
    scrollThreshold = 150,
    scrollSpeed = 50
  } = options;
  
  const [showExitIntent, setShowExitIntent] = useState(false);
  const [hasTriggered, setHasTriggered] = useState(false);
  const lastScrollY = useRef(0);
  const lastScrollTime = useRef(Date.now());
  const scrollUpDistance = useRef(0);

  const triggerExitIntent = useCallback(() => {
    if (hasTriggered) return;
    
    const hasSeenExit = sessionStorage.getItem('exit_intent_shown');
    if (hasSeenExit) return;

    setShowExitIntent(true);
    setHasTriggered(true);
    sessionStorage.setItem('exit_intent_shown', 'true');
  }, [hasTriggered]);

  // Desktop: Mouse leave detection
  const handleMouseLeave = useCallback(
    (e: MouseEvent) => {
      if (e.clientY <= threshold) {
        triggerExitIntent();
      }
    },
    [threshold, triggerExitIntent]
  );

  // Mobile: Scroll up detection
  const handleScroll = useCallback(() => {
    const currentScrollY = window.scrollY;
    const currentTime = Date.now();
    const timeDiff = currentTime - lastScrollTime.current;
    const scrollDiff = lastScrollY.current - currentScrollY;
    
    // Only track scroll up (positive scrollDiff means scrolling up)
    if (scrollDiff > 0) {
      scrollUpDistance.current += scrollDiff;
      
      // Calculate scroll speed (pixels per 100ms)
      const speed = timeDiff > 0 ? (scrollDiff / timeDiff) * 100 : 0;
      
      // Trigger if user scrolled up enough distance with sufficient speed
      // and is near the top of the page
      if (
        scrollUpDistance.current >= scrollThreshold && 
        speed >= scrollSpeed &&
        currentScrollY < 100
      ) {
        triggerExitIntent();
        scrollUpDistance.current = 0;
      }
    } else {
      // Reset scroll up tracking when scrolling down
      scrollUpDistance.current = 0;
    }
    
    lastScrollY.current = currentScrollY;
    lastScrollTime.current = currentTime;
  }, [scrollThreshold, scrollSpeed, triggerExitIntent]);

  // Mobile: Back button / navigation detection
  const handlePopState = useCallback(() => {
    triggerExitIntent();
  }, [triggerExitIntent]);

  // Mobile: Visibility change (switching apps/tabs)
  const handleVisibilityChange = useCallback(() => {
    if (document.visibilityState === 'hidden') {
      // Don't show immediately, but mark intent
      // The popup will show when they come back
    }
  }, []);

  useEffect(() => {
    const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || 
                     window.innerWidth < 768;
    
    // Delay before enabling exit intent
    const timer = setTimeout(() => {
      if (isMobile) {
        // Mobile listeners
        window.addEventListener('scroll', handleScroll, { passive: true });
        window.addEventListener('popstate', handlePopState);
        document.addEventListener('visibilitychange', handleVisibilityChange);
      } else {
        // Desktop listener
        document.addEventListener('mouseleave', handleMouseLeave);
      }
    }, delay);

    return () => {
      clearTimeout(timer);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('popstate', handlePopState);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      document.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, [handleMouseLeave, handleScroll, handlePopState, handleVisibilityChange, delay]);

  const closeExitIntent = useCallback(() => {
    setShowExitIntent(false);
  }, []);

  const resetExitIntent = useCallback(() => {
    setHasTriggered(false);
    scrollUpDistance.current = 0;
    sessionStorage.removeItem('exit_intent_shown');
  }, []);

  return {
    showExitIntent,
    closeExitIntent,
    resetExitIntent,
  };
}
