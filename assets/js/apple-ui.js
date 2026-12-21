/*!
 * Apple Editorial interface behaviours.
 *
 * 1. Reading progress on posts.
 * 2. Topbar material edge after the page scrolls.
 * 3. Mobile sidebar drawer state for assistive tech and Escape-to-close.
 * 4. Search mode class for the desktop top bar.
 * 5. Scroll-triggered reveal for feature tiles and river rows.
 * 6. A small parallax drift on the decorative cover numerals.
 */
(() => {
  const doc = document.documentElement;
  const header = document.getElementById('topbar-wrapper');
  const sidebar = document.getElementById('sidebar');
  const trigger = document.getElementById('sidebar-trigger');
  const mask = document.getElementById('mask');
  const article = document.querySelector('article[data-toc]');
  const topbar = document.getElementById('topbar');
  const searchTrigger = document.getElementById('search-trigger');
  const searchCancel = document.getElementById('search-cancel');
  const tocBar = document.getElementById('toc-bar');
  const tocTrigger = document.getElementById('toc-solo-trigger');
  const tocPopup = document.getElementById('toc-popup');
  const tocPopupContent = document.getElementById('toc-popup-content');
  const tocSource = document.getElementById('toc');
  const tocClose = document.getElementById('toc-popup-close');
  const tocTriggers = document.querySelectorAll('.toc-trigger');
  const ghosts = document.querySelectorAll('.aa-hero__ghost, .aa-story__ghost');
  const inkSection = document.querySelector('.aa-hero, .aa-story');
  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* --- Reading progress and topbar edge --- */
  let bar = null;
  if (article) {
    const track = document.createElement('div');
    track.className = 'reading-progress';
    track.setAttribute('aria-hidden', 'true');
    bar = document.createElement('span');
    track.appendChild(bar);
    document.body.prepend(track);
  }

  let scheduled = false;
  const update = () => {
    scheduled = false;
    const y = window.scrollY || doc.scrollTop || 0;

    if (header) header.classList.toggle('is-scrolled', y > 6);
    if (header && inkSection) {
      header.classList.toggle('is-ink', y < inkSection.offsetHeight - 1);
    }

    if (bar) {
      const max = doc.scrollHeight - window.innerHeight;
      const progress = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
      bar.style.transform = `scaleX(${progress})`;
    }

    if (ghosts.length) {
      const drift = motionQuery.matches ? 0 : Math.min(y, window.innerHeight) * 0.1;
      ghosts.forEach((ghost) => {
        ghost.style.transform = `translate3d(0, ${drift.toFixed(2)}px, 0)`;
      });
    }

    if (tocBar && tocTrigger) {
      const barHeight = header ? header.offsetHeight : 0;
      tocBar.classList.toggle('invisible', tocTrigger.getBoundingClientRect().top > barHeight - 4);
    }
  };
  const requestUpdate = () => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(update);
  };

  window.addEventListener('scroll', requestUpdate, { passive: true });
  window.addEventListener('resize', requestUpdate, { passive: true });
  window.addEventListener('load', requestUpdate, { once: true });
  requestUpdate();

  /* --- Sidebar drawer state --- */
  if (sidebar && trigger) {

  const drawer = window.matchMedia('(max-width: 991.98px)');
  const closeButton = document.getElementById('sidebar-close');
  let wasOpen = false;
  trigger.setAttribute('aria-controls', 'sidebar');

  closeButton?.addEventListener('click', () => mask?.click());

  const syncDrawer = () => {
    const open = document.body.hasAttribute('sidebar-display');

    if (drawer.matches) {
      sidebar.inert = !open;
      sidebar.setAttribute('aria-hidden', open ? 'false' : 'true');
    } else {
      sidebar.inert = false;
      sidebar.removeAttribute('aria-hidden');
    }

    trigger.setAttribute('aria-expanded', open ? 'true' : 'false');

    if (open && !wasOpen) {
      closeButton?.focus({ preventScroll: true });
    } else if (!open && wasOpen) {
      trigger.focus({ preventScroll: true });
    }
    wasOpen = open;
  };

  new MutationObserver(syncDrawer).observe(document.body, {
    attributes: true,
    attributeFilter: ['sidebar-display'],
  });
  drawer.addEventListener('change', syncDrawer);
  syncDrawer();

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && document.body.hasAttribute('sidebar-display')) {
      mask?.click();
    }
  });

  /* Keep keyboard focus inside the open drawer. */
  sidebar.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab' || !document.body.hasAttribute('sidebar-display')) return;

    const focusable = [
      ...sidebar.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'),
    ].filter((element) => element.offsetParent !== null);

    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  /* --- Drag the drawer closed, 1:1 with the finger --- */
  let drag = null;
  let draggedAt = 0;

  const rubberband = (overshoot, dimension, constant = 0.55) =>
    (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot));

  // Links and the avatar are draggable by default; that native drag cancels
  // the pointer stream and would fight the drawer gesture.
  sidebar.addEventListener('dragstart', (event) => event.preventDefault());

  const currentX = () => {
    const transform = getComputedStyle(sidebar).transform;
    if (!transform || transform === 'none') return 0;
    return new DOMMatrixReadOnly(transform).m41;
  };

  sidebar.addEventListener('pointerdown', (event) => {
    if (!drawer.matches || !document.body.hasAttribute('sidebar-display')) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (drag) return;

    drag = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      baseX: currentX(),
      x: 0,
      started: false,
      lastX: event.clientX,
      lastT: performance.now(),
      vx: 0,
    };
    drag.x = drag.baseX;
  });

  sidebar.addEventListener('pointermove', (event) => {
    if (!drag || event.pointerId !== drag.id) return;

    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;

    if (!drag.started) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dy) > Math.abs(dx)) {
        drag = null;
        return;
      }
      drag.started = true;
      sidebar.setPointerCapture(event.pointerId);
      sidebar.style.transition = 'none';
      drag.baseX = currentX();
    }

    event.preventDefault();

    const width = sidebar.offsetWidth;
    let next = drag.baseX + dx;
    if (next > 0) next = rubberband(next, width);
    if (next < -width) next = -width - rubberband(-width - next, width);

    drag.x = next;
    sidebar.style.transform = `translateX(${next}px)`;

    const now = performance.now();
    const dt = now - drag.lastT;
    if (dt > 0) {
      drag.vx = (event.clientX - drag.lastX) / dt;
      drag.lastX = event.clientX;
      drag.lastT = now;
    }
  });

  const finishDrag = (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    const state = drag;
    drag = null;
    if (!state.started) return;

    if (sidebar.hasPointerCapture(event.pointerId)) {
      sidebar.releasePointerCapture(event.pointerId);
    }

    draggedAt = performance.now();

    const width = sidebar.offsetWidth;
    const projected = state.x + state.vx * 499;
    const close =
      event.type !== 'pointercancel' &&
      (projected < -width * 0.35 || state.vx < -0.25);

    // Restore the transition before the transform changes so the drawer
    // springs from its live on-screen position, not from the resting value.
    sidebar.style.transition = '';
    void sidebar.offsetWidth;
    if (close && mask) mask.click();
    sidebar.style.transform = '';
  };

  sidebar.addEventListener('pointerup', finishDrag);
  sidebar.addEventListener('pointercancel', finishDrag);

  sidebar.addEventListener(
    'click',
    (event) => {
      if (performance.now() - draggedAt < 250) {
        event.preventDefault();
        event.stopPropagation();
      }
    },
    true
  );
  }

  /* --- Top bar search mode --- */
  const closeSearch = () => {
    topbar?.classList.remove('is-searching');
  };

  searchTrigger?.addEventListener('click', () => {
    topbar?.classList.add('is-searching');
    searchTrigger.classList.add('d-none');
  });

  searchCancel?.addEventListener('click', closeSearch);

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && topbar?.classList.contains('is-searching')) {
      searchCancel?.click();
    }
  });

  /* --- Scroll-triggered reveal --- */
  const revealElements = document.querySelectorAll('[data-aa-reveal]');
  const revealAll = () => revealElements.forEach((element) => element.classList.add('is-inview'));

  if (revealElements.length) {
    if (motionQuery.matches || typeof IntersectionObserver === 'undefined') {
      revealAll();
    } else {
      const observer = new IntersectionObserver(
        (entries, instance) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add('is-inview');
            instance.unobserve(entry.target);
          });
        },
        { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }
      );

      revealElements.forEach((element) => observer.observe(element));
      motionQuery.addEventListener('change', (event) => {
        if (event.matches) {
          observer.disconnect();
          revealAll();
        }
      });
    }
  }

  /* --- Table of contents (all widths) ---
   *
   * Chirpy only binds the popup below 1200px, where its layout hides the
   * right-hand panel. The editorial layout uses the popup at every width.
   * The theme has already populated #toc (desktop) or #toc-popup-content
   * (mobile) by the time this deferred script runs. */
  if (tocPopup && tocPopupContent) {
    const lockScroll = (locked) => doc.classList.toggle('overflow-hidden', locked);

    const closeToc = () => {
      if (tocPopup.open) tocPopup.close();
      lockScroll(false);
    };

    const openToc = () => {
      if (tocSource && tocSource.children.length > 0) {
        tocPopupContent.innerHTML = tocSource.innerHTML;
      }
      if (!tocPopup.open) tocPopup.showModal();
      lockScroll(true);
      tocPopupContent.querySelector('.is-active-link')?.scrollIntoView({ block: 'center' });
    };

    tocTriggers.forEach((button) => {
      button.onclick = (event) => {
        event.preventDefault();
        openToc();
      };
    });

    if (tocClose) {
      tocClose.onclick = (event) => {
        event.preventDefault();
        closeToc();
      };
    }

    tocPopup.onclick = (event) => {
      if (event.target !== tocPopup) return;
      const rect = tocPopup.getBoundingClientRect();
      if (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      ) {
        closeToc();
      }
    };

    tocPopup.oncancel = (event) => {
      event.preventDefault();
      closeToc();
    };

    tocPopupContent.addEventListener('click', (event) => {
      if (event.target.closest('a')) closeToc();
    });
  }

  doc.classList.add('aa-ui-ready');
})();
