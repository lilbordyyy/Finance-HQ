(() => {
  const dialog = document.getElementById('lightbox');
  const img = document.getElementById('lightbox-img');
  const cap = document.getElementById('lightbox-cap');
  if (!dialog || !img || !cap) return;

  const root = document.documentElement;
  const closeBtn = dialog.querySelector('.lightbox-close');
  let lastTrigger = null;
  let pointerDownOnBackdrop = false;

  const setScrollLock = (locked) => {
    if (!root || !root.classList) return;
    if (locked) {
      root.classList.add('lightbox-open');
    } else {
      root.classList.remove('lightbox-open');
    }
  };

  const isOutsideDialog = (e) => {
    const rect = dialog.getBoundingClientRect();
    return (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    );
  };

  const open = (trigger) => {
    if (typeof dialog.showModal !== 'function' || dialog.open) return;
    const previewImg = trigger.querySelector('img');
    if (!previewImg) return;
    lastTrigger = trigger;
    pointerDownOnBackdrop = false;
    img.src = previewImg.currentSrc || previewImg.src;
    img.alt = '';
    cap.textContent = previewImg.alt || '';
    dialog.showModal();
    setScrollLock(true);
  };

  document.querySelectorAll('.preview-trigger[data-zoom]').forEach((el) => {
    el.addEventListener('click', () => open(el));
  });

  if (closeBtn) {
    closeBtn.addEventListener('click', () => {
      if (dialog.open && typeof dialog.close === 'function') dialog.close();
    });
  }

  dialog.addEventListener('pointerdown', (e) => {
    const primaryPointer = (e.button === undefined || e.button === 0) && e.isPrimary !== false;
    pointerDownOnBackdrop =
      dialog.open &&
      primaryPointer &&
      e.target === dialog &&
      isOutsideDialog(e);
  });

  dialog.addEventListener('pointercancel', () => {
    pointerDownOnBackdrop = false;
  });

  dialog.addEventListener('click', (e) => {
    const startedOnBackdrop = pointerDownOnBackdrop;
    pointerDownOnBackdrop = false;
    if (
      !startedOnBackdrop ||
      e.target !== dialog ||
      !dialog.open ||
      typeof dialog.close !== 'function' ||
      e.detail <= 0
    ) {
      return;
    }
    if (isOutsideDialog(e)) {
      dialog.close();
    }
  });

  dialog.addEventListener('close', () => {
    pointerDownOnBackdrop = false;
    setScrollLock(false);
    img.removeAttribute('src');
    img.alt = '';
    cap.textContent = '';
    if (lastTrigger) {
      lastTrigger.focus();
      lastTrigger = null;
    }
  });
})();
