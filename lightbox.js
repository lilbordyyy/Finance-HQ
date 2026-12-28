(() => {
  const dialog = document.getElementById('lightbox');
  const img = document.getElementById('lightbox-img');
  const cap = document.getElementById('lightbox-cap');
  if (!dialog || !img || !cap) return;

  const closeBtn = dialog.querySelector('.lightbox-close');
  let lastTrigger = null;

  const open = (trigger) => {
    if (typeof dialog.showModal !== 'function' || dialog.open) return;
    const previewImg = trigger.querySelector('img');
    if (!previewImg) return;
    lastTrigger = trigger;
    img.src = previewImg.currentSrc || previewImg.src;
    img.alt = '';
    cap.textContent = previewImg.alt || '';
    dialog.showModal();
  };

  document.querySelectorAll('.preview-trigger[data-zoom]').forEach((el) => {
    el.addEventListener('click', () => open(el));
  });

  if (closeBtn) {
    closeBtn.addEventListener('click', () => {
      if (dialog.open && typeof dialog.close === 'function') dialog.close();
    });
  }

  dialog.addEventListener('click', (e) => {
    if (e.target !== dialog || !dialog.open || typeof dialog.close !== 'function' || e.detail <= 0) {
      return;
    }
    const rect = dialog.getBoundingClientRect();
    const insideDialog =
      e.clientX >= rect.left &&
      e.clientX <= rect.right &&
      e.clientY >= rect.top &&
      e.clientY <= rect.bottom;
    if (!insideDialog) {
      dialog.close();
    }
  });

  dialog.addEventListener('close', () => {
    img.removeAttribute('src');
    img.alt = '';
    cap.textContent = '';
    if (lastTrigger) {
      lastTrigger.focus();
      lastTrigger = null;
    }
  });
})();
