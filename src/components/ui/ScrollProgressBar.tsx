import { useEffect, useState } from "react";

/** How far the page is scrolled: empty at the top, full at the end. CSS hides it under reduced motion. */
export function ScrollProgressBar() {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let frame = 0;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const distance = document.documentElement.scrollHeight - window.innerHeight;
        setProgress(distance > 0 ? Math.min(1, Math.max(0, window.scrollY / distance)) : 0);
      });
    };
    window.addEventListener("scroll", measure, { passive: true });
    measure();
    return () => {
      window.removeEventListener("scroll", measure);
      cancelAnimationFrame(frame);
    };
  }, []);

  return <div className="scroll-progress-bar" style={{ width: `${progress * 100}%` }} />;
}
