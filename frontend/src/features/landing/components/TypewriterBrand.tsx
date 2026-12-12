import { useEffect, useState } from "react";

const WORDS = ["SPEAROW", "SPIRAL", "ESPIRAL"] as const;
const TYPE_SPEED_MS = 95;
const DELETE_SPEED_MS = 55;
const PAUSE_AFTER_WORD_MS = 1800;
const PAUSE_BEFORE_NEXT_MS = 320;

export function TypewriterBrand() {
  const [wordIndex, setWordIndex] = useState(0);
  const [charIndex, setCharIndex] = useState<number>(WORDS[0].length);
  const [isDeleting, setIsDeleting] = useState(false);

  const currentWord = WORDS[wordIndex] ?? WORDS[0];
  const visibleText = currentWord.slice(0, charIndex);

  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout>;

    if (!isDeleting && charIndex < currentWord.length) {
      timeoutId = setTimeout(() => {
        setCharIndex((prev) => prev + 1);
      }, TYPE_SPEED_MS);
    } else if (!isDeleting && charIndex === currentWord.length) {
      timeoutId = setTimeout(() => {
        setIsDeleting(true);
      }, PAUSE_AFTER_WORD_MS);
    } else if (isDeleting && charIndex > 0) {
      timeoutId = setTimeout(() => {
        setCharIndex((prev) => prev - 1);
      }, DELETE_SPEED_MS);
    } else {
      timeoutId = setTimeout(() => {
        setIsDeleting(false);
        setWordIndex((prev) => (prev + 1) % WORDS.length);
      }, PAUSE_BEFORE_NEXT_MS);
    }

    return () => clearTimeout(timeoutId);
  }, [charIndex, currentWord.length, isDeleting]);

  return (
    <span
      aria-label="Spearow"
      className="font-pixel inline-flex items-center text-4xl sm:text-5xl lg:text-6xl font-bold tracking-wider text-white select-none"
    >
      <span className="bg-gradient-to-r from-white via-[#E0F2FE] to-[#C4B5FD] bg-clip-text text-transparent">
        {visibleText}
      </span>
      <span
        aria-hidden="true"
        className="ml-1 inline-block h-[0.85em] w-[0.14em] bg-[#38BDF8] animate-pulse"
      />
    </span>
  );
}
