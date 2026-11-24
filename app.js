(() => {
  const pageContent = document.querySelector("#page-content");
  const siteHeader = document.querySelector("#site-header");
  const projectScreen = document.querySelector("[data-project-screen]");
  const closeProjectButton = document.querySelector("[data-project-close]");
  const menuToggle = document.querySelector("[data-menu-toggle]");
  const primaryNavigation = document.querySelector("#primary-navigation");
  const projectCards = [...document.querySelectorAll("[data-project-trigger]")];
  const copyButton = document.querySelector("[data-copy-email]");
  const copyStatus = document.querySelector("[data-copy-status]");
  const timeLabel = document.querySelector("#tbilisi-time");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  let activeCard = null;
  let transitionLayer = null;
  let projectIsOpen = false;
  let transitionInProgress = false;
  let closeAfterOpen = false;
  let pendingHistoryCard = null;
  let previousBodyOverflow = "";

  function updateTbilisiTime() {
    if (!timeLabel) return;
    timeLabel.textContent = new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
      timeZone: "Asia/Tbilisi"
    }).format(new Date());
  }

  function setMenuOpen(isOpen) {
    siteHeader.classList.toggle("is-menu-open", isOpen);
    menuToggle.setAttribute("aria-expanded", String(isOpen));
    menuToggle.setAttribute("aria-label", isOpen ? "Close navigation menu" : "Open navigation menu");
    menuToggle.textContent = isOpen ? "Close" : "Menu";
  }

  function createTransitionLayer(card) {
    const bounds = card.getBoundingClientRect();
    const layer = document.createElement("div");
    layer.className = "project-card project-card--transition " + card.classList[1];
    layer.innerHTML = card.innerHTML;
    layer.setAttribute("aria-hidden", "true");
    layer.style.width = bounds.width + "px";
    layer.style.height = bounds.height + "px";
    layer.style.borderRadius = window.getComputedStyle(card).borderRadius;
    layer.style.top = "0";
    layer.style.left = "0";
    projectScreen.append(layer);

    return {
      element: layer,
      bounds,
      widthScale: window.innerWidth / bounds.width,
      heightScale: window.innerHeight / bounds.height
    };
  }

  function animateLayer(layer, from, to, borderRadius, backgroundColor) {
    const duration = reducedMotion.matches ? 0 : 0.72;

    if (window.gsap && duration > 0) {
      return new Promise(resolve => {
        window.gsap.to(layer, {
          x: to.x,
          y: to.y,
          scaleX: to.scaleX,
          scaleY: to.scaleY,
          borderRadius,
          backgroundColor,
          duration,
          ease: "power3.inOut",
          onComplete: resolve
        });
      });
    }

    if (duration === 0) {
      layer.style.transform =
        "translate3d(" + to.x + "px, " + to.y + "px, 0) scale(" + to.scaleX + ", " + to.scaleY + ")";
      layer.style.borderRadius = borderRadius;
      layer.style.backgroundColor = backgroundColor;
      return Promise.resolve();
    }

    const animation = layer.animate(
      [
        {
          transform:
            "translate3d(" + from.x + "px, " + from.y + "px, 0) scale(" + from.scaleX + ", " + from.scaleY + ")",
          borderRadius: from.borderRadius,
          backgroundColor: from.backgroundColor
        },
        {
          transform:
            "translate3d(" + to.x + "px, " + to.y + "px, 0) scale(" + to.scaleX + ", " + to.scaleY + ")",
          borderRadius,
          backgroundColor
        }
      ],
      {
        duration: 720,
        easing: "cubic-bezier(0.22, 0.8, 0.18, 1)",
        fill: "forwards"
      }
    );

    return animation.finished.then(() => {
      layer.style.transform =
        "translate3d(" + to.x + "px, " + to.y + "px, 0) scale(" + to.scaleX + ", " + to.scaleY + ")";
      layer.style.borderRadius = borderRadius;
      layer.style.backgroundColor = backgroundColor;
    });
  }

  function lockProjectPage() {
    previousBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    pageContent.inert = true;
    pageContent.setAttribute("aria-hidden", "true");
    siteHeader.classList.add("is-project-open");
    closeProjectButton.hidden = false;
    closeProjectButton.disabled = true;
    projectScreen.hidden = false;
    projectScreen.setAttribute("aria-hidden", "false");
  }

  function unlockProjectPage() {
    document.body.style.overflow = previousBodyOverflow;
    pageContent.inert = false;
    pageContent.removeAttribute("aria-hidden");
    siteHeader.classList.remove("is-project-open");
    siteHeader.classList.remove("is-menu-open");
    closeProjectButton.hidden = true;
    closeProjectButton.disabled = false;
    projectScreen.classList.remove("is-open");
    projectScreen.style.backgroundColor = "";
    projectScreen.hidden = true;
  }

  async function openProject(card, fromHistory = false) {
    if (projectIsOpen || transitionInProgress) return;

    transitionInProgress = true;
    projectIsOpen = true;
    activeCard = card;
    setMenuOpen(false);
    lockProjectPage();

    const projectId = card.dataset.projectTrigger;
    const fromCard = createTransitionLayer(card);
    transitionLayer = fromCard.element;

    if (window.gsap && !reducedMotion.matches) {
      window.gsap.set(transitionLayer, {
        x: fromCard.bounds.left,
        y: fromCard.bounds.top,
        scaleX: 1,
        scaleY: 1,
        transformOrigin: "top left"
      });
    } else {
      transitionLayer.style.transform =
        "translate3d(" + fromCard.bounds.left + "px, " + fromCard.bounds.top + "px, 0) scale(1, 1)";
    }

    if (!fromHistory) {
      history.pushState(
        Object.assign({}, history.state || {}, { projectPage: projectId }),
        "",
        "#project-" + projectId
      );
    }

    await animateLayer(
      transitionLayer,
      {
        x: fromCard.bounds.left,
        y: fromCard.bounds.top,
        scaleX: 1,
        scaleY: 1,
        borderRadius: window.getComputedStyle(card).borderRadius,
        backgroundColor: window.getComputedStyle(card).backgroundColor
      },
      { x: 0, y: 0, scaleX: fromCard.widthScale, scaleY: fromCard.heightScale },
      "0px",
      window.getComputedStyle(card).backgroundColor
    );

    if (!projectIsOpen) return;

    transitionLayer.remove();
    transitionLayer = null;
    projectScreen.classList.add("is-open");
    projectScreen.style.backgroundColor = "#fff";
    closeProjectButton.disabled = false;
    transitionInProgress = false;

    if (closeAfterOpen) {
      const nextCard = pendingHistoryCard;
      closeAfterOpen = false;
      pendingHistoryCard = null;
      await closeProject(true);
      if (nextCard) openProject(nextCard, true);
      return;
    }

    closeProjectButton.focus({ preventScroll: true });
  }

  async function closeProject(fromHistory = false) {
    if (!projectIsOpen || transitionInProgress) return;

    if (!fromHistory && history.state && history.state.projectPage) {
      history.back();
      return;
    }

    transitionInProgress = true;
    closeProjectButton.disabled = true;

    if (transitionLayer) transitionLayer.remove();
    projectScreen.classList.remove("is-open");
    projectScreen.style.backgroundColor = "transparent";

    const fromCard = createTransitionLayer(activeCard);
    transitionLayer = fromCard.element;
    const fullScreenState = {
      x: 0,
      y: 0,
      scaleX: fromCard.widthScale,
      scaleY: fromCard.heightScale,
      borderRadius: "0px",
      backgroundColor: "#fff"
    };
    const cardStyle = window.getComputedStyle(activeCard);

    if (window.gsap && !reducedMotion.matches) {
      window.gsap.set(transitionLayer, {
        x: 0,
        y: 0,
        scaleX: fromCard.widthScale,
        scaleY: fromCard.heightScale,
        transformOrigin: "top left",
        borderRadius: 0,
        backgroundColor: "#fff"
      });
      window.gsap.set(transitionLayer.children, { autoAlpha: 0 });
      window.gsap.to(transitionLayer.children, { autoAlpha: 1, duration: 0.2, stagger: 0.025, ease: "power1.out" });
    } else {
      transitionLayer.style.transform =
        "translate3d(0, 0, 0) scale(" + fromCard.widthScale + ", " + fromCard.heightScale + ")";
      transitionLayer.style.borderRadius = "0px";
      transitionLayer.style.backgroundColor = "#fff";
    }

    await animateLayer(
      transitionLayer,
      fullScreenState,
      { x: fromCard.bounds.left, y: fromCard.bounds.top, scaleX: 1, scaleY: 1 },
      cardStyle.borderRadius,
      cardStyle.backgroundColor
    );

    transitionLayer.remove();
    transitionLayer = null;
    projectIsOpen = false;
    unlockProjectPage();
    transitionInProgress = false;
    activeCard.focus({ preventScroll: true });
    activeCard = null;

  }

  function initializeCardStack() {
    if (!window.gsap || !window.ScrollTrigger || reducedMotion.matches) return;

    window.gsap.registerPlugin(window.ScrollTrigger);
    const cards = window.gsap.utils.toArray(".project-card[data-project-trigger]");

    cards.forEach((card, index) => {
      window.gsap.fromTo(
        card,
        { y: 72, rotationX: 6, scale: 0.95, transformPerspective: 1500, transformOrigin: "center top" },
        {
          y: 0,
          rotationX: 0,
          scale: 1,
          ease: "none",
          scrollTrigger: {
            trigger: card,
            start: "top 92%",
            end: "top 24%",
            scrub: 0.7,
            invalidateOnRefresh: true
          }
        }
      );

      if (index < cards.length - 1) {
        window.gsap.to(card, {
          y: -14,
          rotationX: -1.5,
          scale: 0.97,
          transformOrigin: "center top",
          ease: "none",
          scrollTrigger: {
            trigger: cards[index + 1],
            start: "top bottom",
            end: "top 88px",
            scrub: true,
            invalidateOnRefresh: true
          }
        });
      }
    });
  }

  menuToggle.addEventListener("click", () => {
    setMenuOpen(menuToggle.getAttribute("aria-expanded") !== "true");
  });

  primaryNavigation.querySelectorAll("a[href^='#']").forEach(link => {
    link.addEventListener("click", () => setMenuOpen(false));
  });

  projectCards.forEach(card => {
    card.addEventListener("click", () => openProject(card));
  });

  closeProjectButton.addEventListener("click", () => closeProject(false));

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      if (projectIsOpen) closeProject(false);
      else if (siteHeader.classList.contains("is-menu-open")) setMenuOpen(false);
    }
  });

  window.addEventListener("popstate", event => {
    if (event.state && event.state.projectPage) {
      const card = projectCards.find(item => item.dataset.projectTrigger === event.state.projectPage);
      if (!card) return;
      if (transitionInProgress) {
        closeAfterOpen = true;
        pendingHistoryCard = card;
        return;
      }
      if (!projectIsOpen) openProject(card, true);
      else if (activeCard !== card) closeProject(true).then(() => openProject(card, true));
      return;
    }

    if (projectIsOpen && transitionInProgress) {
      closeAfterOpen = true;
      pendingHistoryCard = null;
      return;
    }

    if (projectIsOpen) closeProject(true);
  });

  if (copyButton) {
    copyButton.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText("abrykova42@gmail.com");
        copyStatus.textContent = "Email address copied";
      } catch {
        copyStatus.textContent = "Copy is unavailable. Use the email link instead.";
      }
    });
  }

  updateTbilisiTime();
  window.setInterval(updateTbilisiTime, 60_000);
  initializeCardStack();
})();
