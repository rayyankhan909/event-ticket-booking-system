export function scrollToSection(sectionId) {
  if (!sectionId) return false;
  const target = document.getElementById(sectionId);
  if (!target) return false;

  const header = document.querySelector("header");
  const headerOffset = header ? header.offsetHeight + 12 : 96;
  const targetTop = target.getBoundingClientRect().top + window.scrollY - headerOffset;

  window.scrollTo({
    top: Math.max(0, targetTop),
    behavior: "smooth",
  });
  return true;
}
