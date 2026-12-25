(() => {
  const dialog = document.getElementById('lightbox');
  const img = document.getElementById('lightbox-img');
  const cap = document.getElementById('lightbox-cap');
  if (!dialog || !img || !cap) return;

  const closeBtn = dialog.querySelector('.lightbox-close');
  let lastTrigger = null;

  const open = (el) => {
    if (typeof dialog.showModal !== 'function' || dialog.open) return;
    lastTrigger = el;
    img.src = el.currentSrc || el.src;
    img.alt = el.alt || '';
    cap.textContent = el.alt || '';
    dialog.showModal();
  };

  document.querySelectorAll('.preview-img[data-zoom]').forEach((el) => {
    el.addEventListener('click', () => open(el));
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        open(el);
      }
    });
  });

  if (closeBtn) {
    closeBtn.addEventListener('click', () => {
      if (dialog.open && typeof dialog.close === 'function') dialog.close();
    });
  }

  dialog.addEventListener('click', (e) => {
    if (e.target === dialog && dialog.open && typeof dialog.close === 'function') {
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
