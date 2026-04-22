// CURSOR GLOW
const glow = document.querySelector(".cursor-glow");

window.addEventListener("mousemove", (e) => {
  if (glow) {
    glow.style.left = e.clientX + "px";
    glow.style.top = e.clientY + "px";
  }
});

// REVEAL ON SCROLL
const reveals = document.querySelectorAll(".reveal");

function revealOnScroll() {
  const triggerBottom = window.innerHeight * 0.85;

  reveals.forEach((item) => {
    const rect = item.getBoundingClientRect();
    if (rect.top < triggerBottom) {
      item.classList.add("active");
    }
  });
}

window.addEventListener("scroll", revealOnScroll);
window.addEventListener("load", revealOnScroll);

// 3D TILT CARDS
const tiltCards = document.querySelectorAll(".tilt-card");

tiltCards.forEach((card) => {
  card.addEventListener("mousemove", (e) => {
    const rect = card.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const centerX = rect.width / 2;
    const centerY = rect.height / 2;

    const rotateX = -(y - centerY) / 18;
    const rotateY = (x - centerX) / 18;

    card.style.transform = `rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale(1.02)`;
  });

  card.addEventListener("mouseleave", () => {
    card.style.transform = "rotateX(0deg) rotateY(0deg) scale(1)";
  });
});

// PARALLAX ORBS
window.addEventListener("scroll", () => {
  const scrollY = window.scrollY;

  const orb1 = document.querySelector(".orb1");
  const orb2 = document.querySelector(".orb2");
  const orb3 = document.querySelector(".orb3");
  const orb4 = document.querySelector(".orb4");

  if (orb1) orb1.style.transform = `translateY(${scrollY * 0.08}px)`;
  if (orb2) orb2.style.transform = `translateY(${scrollY * -0.06}px)`;
  if (orb3) orb3.style.transform = `translateY(${scrollY * 0.05}px)`;
  if (orb4) orb4.style.transform = `translateY(${scrollY * -0.08}px)`;
});