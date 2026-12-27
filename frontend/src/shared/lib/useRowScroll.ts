import { useEffect, useRef, useState } from "react";

/** Fileira que rola para o lado: diz se há para onde ir e avança uma fração da largura visível. */
export function useRowScroll<T extends HTMLElement>(step: number) {
  const track = useRef<T>(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  const measure = () => {
    const el = track.current;
    if (!el) return;
    const start = el.scrollLeft <= 1;
    const end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 1;
    setEdges((current) => (current.start === start && current.end === end ? current : { start, end }));
  };
  useEffect(measure);

  const scroll = (direction: -1 | 1) =>
    track.current?.scrollBy({ left: direction * track.current.clientWidth * step, behavior: "smooth" });

  return { track, edges, measure, scroll };
}
