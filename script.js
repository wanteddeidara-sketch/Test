document.addEventListener('DOMContentLoaded', () => {
  // ===== Статус магазина =====
  function checkShopStatus() {
    const now = new Date();
    const utcH = now.getUTCHours();
    const utcD = now.getUTCDay();
    const localHour = (utcH + 5 + 24) % 24; // Asia/Almaty UTC+5
    let open = false;
    if (utcD >= 1 && utcD <= 5) open = localHour >= 8 && localHour < 18;
    else if (utcD === 6) open = localHour >= 9 && localHour < 17;

    const el = document.getElementById('shop-status');
    if (el) el.innerHTML = open ? '&#9989; Магазин открыт' : '&#10060; Магазин закрыт';
  }
  checkShopStatus();
  setInterval(checkShopStatus, 60000);

  // ===== Шапка (shrink) =====
  const header = document.querySelector('header');
  const headerInfo = document.querySelector('.header-info');
  const shrinkThreshold = 50;
  const hideInfoThreshold = 120;

  window.addEventListener('scroll', () => {
    if (header) header.classList.toggle('shrink', window.scrollY > shrinkThreshold);
    if (headerInfo) {
      if (window.innerWidth <= 768) {
        headerInfo.classList.toggle('hide-info', window.scrollY > hideInfoThreshold);
      } else {
        headerInfo.classList.remove('hide-info');
      }
    }
  });

  // ===== Слайдер "О нас" =====
  const slides = document.querySelectorAll('.about-slideshow .slide');
  if (slides.length) {
    let slideIndex = 0;
    const showSlides = () => {
      slides.forEach((s, i) => s.classList.toggle('active', i === slideIndex));
      slideIndex = (slideIndex + 1) % slides.length;
      setTimeout(showSlides, 7000);
    };
    showSlides();
  }

  // ===== Авто-карусель: seamless loop + drag/touch to pause/drag (pointer events) =====
  (function initSeamlessCarousel() {
    const carousel = document.getElementById('dealers-carousel') || document.querySelector('.carousel');
    if (!carousel) return;

    // подготовка контейнера
    carousel.style.overflow = 'hidden';
    carousel.style.position = carousel.style.position || 'relative';

    // создаём/получаем трек
    let track = carousel.querySelector('.carousel-track');
    if (!track) {
      track = document.createElement('div');
      track.className = 'carousel-track';
      // переносим все элементные дети в трек (убираем возможные текстовые ноды)
      const nodes = Array.from(carousel.childNodes).filter(n => n.nodeType === 1);
      nodes.forEach(n => track.appendChild(n));
      carousel.appendChild(track);
    }

    // элементы (оригинальные - до дублирования)
    let originalItems = Array.from(track.children);
    if (originalItems.length === 0) return;

    const originalCount = originalItems.length;

    // дублируем оригинальный набор 1 раз для seamless-loop
    for (let i = 0; i < originalCount; i++) {
      track.appendChild(originalItems[i].cloneNode(true));
    }

    // стиль трека
    track.style.display = 'flex';
    track.style.flexWrap = 'nowrap';
    track.style.alignItems = 'stretch';
    track.style.willChange = 'transform';
    track.style.transform = 'translateX(0px)';

    // вычисление ширины оригинального набора (учитываем marginRight)
    function calcOriginalWidth() {
      originalItems = Array.from(track.children).slice(0, originalCount);
      let w = 0;
      for (let i = 0; i < originalItems.length; i++) {
        const r = originalItems[i].getBoundingClientRect().width || 0;
        const mr = parseFloat(getComputedStyle(originalItems[i]).marginRight || 0) || 0;
        w += r + mr;
      }
      return w;
    }

    let originalWidth = calcOriginalWidth();

    // если картинки ещё не загрузились и ширина = 0, пересчитаем после загрузки
    if (!originalWidth || originalWidth < 1) {
      const imgs = carousel.querySelectorAll('img');
      let remaining = imgs.length;
      if (remaining === 0) {
        originalWidth = calcOriginalWidth();
      } else {
        imgs.forEach(img => {
          if (img.complete) {
            remaining--;
          } else {
            img.addEventListener('load', () => {
              remaining--;
              if (remaining <= 0) originalWidth = calcOriginalWidth();
            });
            img.addEventListener('error', () => {
              remaining--;
              if (remaining <= 0) originalWidth = calcOriginalWidth();
            });
          }
        });
        // safety timeout
        setTimeout(() => { originalWidth = calcOriginalWidth(); }, 800);
      }
    }

    // анимация
    let pos = 0;
    let speed = 0.45; // px/кадр, подбери по вкусу
    let paused = false;
    let rafId = null;

    function step() {
      if (!paused && originalWidth > 0) {
        pos -= speed;
        if (Math.abs(pos) >= originalWidth) {
          pos += originalWidth;
        }
        track.style.transform = `translateX(${pos}px)`;
      } else if (!paused && originalWidth === 0) {
        // если ширина ещё 0 — делаем небольшой сдвиг, чтобы было видно, что algo работает
        pos -= speed;
        track.style.transform = `translateX(${pos}px)`;
      }
      rafId = requestAnimationFrame(step);
    }
    step();

    // pointer events — единый обработчик для мыши/тачей
    let isDown = false;
    let startX = 0;
    let startPos = 0;

    function onPointerDown(e) {
      isDown = true;
      paused = true;
      startX = e.clientX ?? (e.touches && e.touches[0].clientX) ?? 0;
      startPos = pos;
      // удерживаем указатель
      if (e.pointerId && track.setPointerCapture) {
        try { track.setPointerCapture(e.pointerId); } catch (er) {}
      }
      e.preventDefault && e.preventDefault();
    }
    function onPointerMove(e) {
      if (!isDown) return;
      const clientX = e.clientX ?? (e.touches && e.touches[0].clientX) ?? 0;
      const dx = clientX - startX;
      pos = startPos + dx;
      track.style.transform = `translateX(${pos}px)`;
      e.preventDefault && e.preventDefault();
    }
    function onPointerUp(e) {
      if (!isDown) return;
      isDown = false;
      paused = false;
      if (e.pointerId && track.releasePointerCapture) {
        try { track.releasePointerCapture(e.pointerId); } catch (er) {}
      }
    }

    // Подписка: используем pointer events когда доступны, fallback — mouse/touch
    if (window.PointerEvent) {
      track.addEventListener('pointerdown', onPointerDown);
      window.addEventListener('pointermove', onPointerMove, { passive: false });
      window.addEventListener('pointerup', onPointerUp);
    } else {
      // mouse
      track.addEventListener('mousedown', onPointerDown);
      window.addEventListener('mousemove', onPointerMove, { passive: false });
      window.addEventListener('mouseup', onPointerUp);
      // touch
      track.addEventListener('touchstart', onPointerDown, { passive: false });
      window.addEventListener('touchmove', onPointerMove, { passive: false });
      window.addEventListener('touchend', onPointerUp);
    }

    // пересчёт при ресайзе (debounce)
    let resizeTimer = null;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        originalWidth = calcOriginalWidth();
      }, 120);
    });
  })();

}); // <-- важное закрытие DOMContentLoaded
