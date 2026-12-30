"use strict";

/* Replace with your live Google Form registration URL */
const DOCTOR_GOOGLE_FORM_URL = "INSERT_GOOGLE_FORM_URL_HERE";

document.addEventListener("DOMContentLoaded", () => {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  document.querySelectorAll("[data-doctor-register-cta]").forEach((cta) => {
    cta.setAttribute("href", DOCTOR_GOOGLE_FORM_URL);
    cta.setAttribute("target", "_blank");
    cta.setAttribute("rel", "noopener noreferrer");
  });

  document.querySelectorAll("[data-scroll-to]").forEach((link) => {
    link.addEventListener("click", (event) => {
      const target = document.querySelector(link.getAttribute("data-scroll-to") || "");
      if (!target) return;
      event.preventDefault();
      target.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
    });
  });

  const revealEls = document.querySelectorAll(".fd-reveal");
  if (!reducedMotion && "IntersectionObserver" in window && revealEls.length) {
    document.documentElement.classList.add("fd-js-ready");
    const observer = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );
    revealEls.forEach((el) => observer.observe(el));
  }
});
