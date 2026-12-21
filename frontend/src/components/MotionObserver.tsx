"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

export default function MotionObserver() {
  const pathname = usePathname();

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const selectors = [
      ".course-item",
      ".service-item",
      ".product-item",
      ".workflow-item",
      ".team-section .card",
      ".gallery-card-btn",
    ].join(", ");

    const elements = Array.from(document.querySelectorAll<HTMLElement>(selectors));
    if (elements.length === 0) return;

    const revealInView = () => {
      elements.forEach((el) => {
        if (el.classList.contains("is-visible")) return;
        const rect = el.getBoundingClientRect();
        if (rect.top < window.innerHeight + 120 && rect.bottom > -120) {
          el.classList.add("is-visible");
        }
      });
    };

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.01, rootMargin: "120px 0px 120px 0px" }
    );

    elements.forEach((el, idx) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight + 120 && rect.bottom > -120) {
        el.classList.add("innova-reveal", "is-visible");
        return;
      }
      el.classList.add("innova-reveal");
      const stagger = (idx % 4) * 50;
      el.style.transitionDelay = `${stagger}ms`;
      observer.observe(el);
    });

    window.addEventListener("scroll", revealInView, { passive: true });
    window.addEventListener("resize", revealInView, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", revealInView);
      window.removeEventListener("resize", revealInView);
    };
  }, [pathname]);

  return null;
}
