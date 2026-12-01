if (window.__fbReelsAutoScrollInitialized) {
  console.debug("[AutoScroll Reels] Ya inicializado.");
} else {
  window.__fbReelsAutoScrollInitialized = true;

  // 1. Engañar a Facebook desde antes que cargue la página (document_start)
  try {
    Object.defineProperty(document, "hidden", { get: () => false, configurable: true });
    Object.defineProperty(document, "visibilityState", { get: () => "visible", configurable: true });
    Object.defineProperty(document, "webkitHidden", { get: () => false, configurable: true });
    Object.defineProperty(document, "webkitVisibilityState", { get: () => "visible", configurable: true });

    const blockVisibility = (e) => e.stopImmediatePropagation();
    window.addEventListener("visibilitychange", blockVisibility, true);
    document.addEventListener("visibilitychange", blockVisibility, true);
    window.addEventListener("blur", blockVisibility, true);
  } catch (err) {}

  const registeredVideos = new WeakSet();
  let isScrolling = false;
  let isEnabled = true;

  chrome.storage.local.get({ autoScrollEnabled: true }, (data) => {
    isEnabled = data.autoScrollEnabled;
  });

  chrome.storage.onChanged.addListener((changes) => {
    if (changes.autoScrollEnabled) {
      isEnabled = changes.autoScrollEnabled.newValue;
    }
  });

  function isReelsPage() {
    return (
      window.location.pathname.includes("/reel") ||
      window.location.pathname.includes("/reels")
    );
  }

  function findNextReelButton() {
    const selectors = [
      '[aria-label="Next Card"]',
      '[aria-label="Next reel"]',
      '[aria-label="Siguiente tarjeta"]',
      '[aria-label="Siguiente reel"]',
      '[aria-label*="Siguiente"]',
      '[aria-label*="Next"]',
    ];

    for (const selector of selectors) {
      const candidates = document.querySelectorAll(selector);
      for (const el of candidates) {
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0 && rect.left > window.innerWidth * 0.65) {
          return el;
        }
      }
    }
    return null;
  }

  function triggerFullClick(element) {
    ["pointerdown", "mousedown", "pointerup", "mouseup", "click"].forEach((type) => {
      element.dispatchEvent(
        new MouseEvent(type, {
          view: window,
          bubbles: true,
          cancelable: true,
          buttons: 1,
        })
      );
    });
  }

  // Busca el contenedor con scroll de Reels para forzar avance si está minimizado
  function scrollReelsContainer() {
    const videos = Array.from(document.querySelectorAll("video"));
    const activeVideo = videos.find((v) => !v.paused && v.duration > 1) || videos[0];
    if (!activeVideo) return false;

    let parent = activeVideo.parentElement;
    while (parent && parent !== document.body) {
      const style = window.getComputedStyle(parent);
      if (
        (style.overflowY === "scroll" || style.overflowY === "auto") &&
        parent.scrollHeight > parent.clientHeight
      ) {
        parent.scrollBy({ top: parent.clientHeight, behavior: "auto" });
        return true;
      }
      parent = parent.parentElement;
    }
    return false;
  }

  function scrollToNextReel() {
    if (!isEnabled || isScrolling) return;
    isScrolling = true;

    const nextButton = findNextReelButton();

    if (nextButton) {
      console.log("[AutoScroll Reels] Avanzando (botón).");
      triggerFullClick(nextButton);
    }

    // Si la ventana está oculta/minimizada, reforzamos con scroll directo y tecla ArrowDown
    setTimeout(() => {
      scrollReelsContainer();
      document.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "ArrowDown",
          code: "ArrowDown",
          keyCode: 40,
          which: 40,
          bubbles: true,
          cancelable: true,
        })
      );
    }, 150);

    setTimeout(() => {
      isScrolling = false;
    }, 1800);
  }

  function checkActiveVideos() {
    if (!isEnabled || !isReelsPage()) return;

    document.querySelectorAll("video").forEach((video) => {
      registerVideo(video);

      if (video.duration && video.duration > 1 && !video.paused) {
        if (video.loop) video.loop = false;

        // Si el video ya llegó al final o le falta menos de 0.6s
        if (video.currentTime >= video.duration - 0.6 || video.ended) {
          scrollToNextReel();
        }
      }
    });
  }

  function registerVideo(video) {
    if (registeredVideos.has(video)) return;
    registeredVideos.add(video);

    let maxTimeReached = 0;
    video.loop = false;

    video.addEventListener("ended", () => {
      if (isEnabled && isReelsPage()) {
        maxTimeReached = 0;
        scrollToNextReel();
      }
    });

    video.addEventListener("timeupdate", () => {
      if (!isEnabled || !isReelsPage() || !video.duration || video.duration < 1) return;
      if (video.loop) video.loop = false;

      if (video.currentTime > maxTimeReached) {
        maxTimeReached = video.currentTime;
      }

      if (maxTimeReached >= video.duration - 1.2 && video.currentTime < 1.2) {
        maxTimeReached = 0;
        scrollToNextReel();
      }
    });

    video.addEventListener("loadedmetadata", () => {
      maxTimeReached = 0;
      video.loop = false;
    });
  }

  // Escuchar el pulso del background.js cuando la ventana está minimizada
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type === "CHECK_REEL_STATUS") {
      checkActiveVideos();
    }
  });

  // Esperar a que exista document.body (porque ahora cargamos en document_start)
  function initObservers() {
    if (!document.body) {
      requestAnimationFrame(initObservers);
      return;
    }
    const observer = new MutationObserver(checkActiveVideos);
    observer.observe(document.body, { childList: true, subtree: true });
    setInterval(checkActiveVideos, 800);
  }

  initObservers();
}