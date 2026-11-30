/* Vanilla replacement for the few theme behaviours that cannot be done with CSS alone. */
(function () {
  'use strict';

  var $ = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };
  var el = function (tag, cls) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    return node;
  };

  /* ---------- Popups: mobile menu, search, cart, shop filter, image zoom ---------- */
  var popup = null;

  function closePopup() {
    if (!popup) return;
    if (popup.placeholder) {
      popup.node.classList.add('mfp-hide');
      popup.placeholder.replaceWith(popup.node);
    }
    popup.bg.remove();
    popup.wrap.remove();
    document.documentElement.classList.remove('fs-locked');
    var opener = popup.opener;
    popup = null;
    if (opener) opener.focus();
  }

  function openPopup(node, options) {
    closePopup();
    var extra = options.side ? ' off-canvas off-canvas-' + options.side : '';
    var bg = el('div', 'mfp-bg mfp-ready' + extra);
    var wrap = el('div', 'mfp-wrap mfp-ready' + extra);
    var container = el('div', 'mfp-container');
    var content = el('div', 'mfp-content');
    var close = el('button', 'mfp-close');
    var placeholder = null;

    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');
    wrap.tabIndex = -1;
    close.type = 'button';
    close.textContent = '×';
    close.setAttribute('aria-label', 'Đóng');

    if (options.move) {
      placeholder = document.createComment('popup');
      node.replaceWith(placeholder);
      node.classList.remove('mfp-hide');
    }
    content.appendChild(node);
    container.appendChild(content);
    wrap.appendChild(container);
    wrap.appendChild(close);
    document.body.appendChild(bg);
    document.body.appendChild(wrap);
    document.documentElement.classList.add('fs-locked');

    wrap.addEventListener('click', function (event) {
      if (event.target === wrap || event.target === container || event.target === close) closePopup();
    });
    popup = { bg: bg, wrap: wrap, node: node, placeholder: placeholder, opener: options.opener };
    wrap.focus();
  }

  $$('[data-open]').forEach(function (trigger) {
    var selector = trigger.getAttribute('data-open');
    trigger.addEventListener('click', function (event) {
      var target = $(selector);
      if (!target) return;
      event.preventDefault();
      var position = trigger.getAttribute('data-pos');
      var side = position === 'left' || position === 'right' ? position : null;
      openPopup(target, { move: true, side: side, opener: trigger });
    });
  });

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') closePopup();
  });

  /* ---------- Sub menus inside the mobile sidebar ---------- */
  $$('.sidebar-menu li.menu-item-has-children, .sidebar-menu li.cat-parent').forEach(function (item) {
    var list = $(':scope > ul', item);
    if (!list) return;
    var button = $(':scope > button.toggle', item);
    if (!button) {
      button = el('button', 'toggle');
      button.type = 'button';
      button.innerHTML = '<i class="icon-angle-down"></i>';
      item.insertBefore(button, list);
    }
    button.setAttribute('aria-label', 'Mở menu con');
    button.setAttribute('aria-expanded', 'false');
    item.classList.add('has-child');
    button.addEventListener('click', function () {
      button.setAttribute('aria-expanded', String(item.classList.toggle('active')));
    });
  });

  /* ---------- Header search: box under the icon on desktop, full screen overlay on small screens ---------- */
  var OVERLAY_MAX_WIDTH = 850;

  $$('.header-search-icon .dgwt-wcas-search-wrapp').forEach(function (wrapp) {
    var trigger = $('.dgwt-wcas-search-icon', wrapp);
    var form = $('.dgwt-wcas-search-form', wrapp);
    var input = $('.dgwt-wcas-search-input', wrapp);
    var overlay = null;
    var placeholder = null;

    // Same placement as the original: the further right the icon, the further left the box opens.
    function place() {
      var box = trigger.getBoundingClientRect();
      var viewport = document.documentElement.clientWidth;
      form.style.left = -Math.round(form.offsetWidth * (box.left + box.width / 2) / viewport) + 'px';
    }

    function openOverlay() {
      overlay = el('div', 'dgwt-wcas-overlay-mobile');
      var bar = el('div', 'dgwt-wcas-om-bar');
      var back = el('button', 'dgwt-wcas-om-return');
      back.type = 'button';
      back.setAttribute('aria-label', 'Quay lại');
      back.innerHTML = '<svg viewBox="0 0 24 24"><path d="M20 11H7.8l5.6-5.6L12 4l-8 8 8 8 1.4-1.4L7.8 13H20z"/></svg>';
      back.addEventListener('click', close);
      placeholder = document.createComment('search');
      wrapp.replaceWith(placeholder);
      wrapp.classList.add('dgwt-wcas-search-wrapp-mobile');
      bar.appendChild(back);
      bar.appendChild(wrapp);
      overlay.appendChild(bar);
      document.body.appendChild(overlay);
      document.documentElement.classList.add('dgwt-wcas-overlay-mobile-on');
    }

    function close() {
      if (overlay) {
        wrapp.classList.remove('dgwt-wcas-search-wrapp-mobile');
        placeholder.replaceWith(wrapp);
        overlay.remove();
        overlay = null;
        document.documentElement.classList.remove('dgwt-wcas-overlay-mobile-on');
      }
      wrapp.classList.remove('dgwt-wcas-layout-icon-open');
      form.style.left = '';
      trigger.setAttribute('aria-expanded', 'false');
    }

    trigger.addEventListener('click', function (event) {
      event.preventDefault();
      if (wrapp.classList.contains('dgwt-wcas-layout-icon-open')) return close();
      wrapp.classList.add('dgwt-wcas-layout-icon-open');
      trigger.setAttribute('aria-expanded', 'true');
      if (window.innerWidth <= OVERLAY_MAX_WIDTH) openOverlay();
      else place();
      input.focus();
    });

    document.addEventListener('click', function (event) {
      // composedPath keeps the original ancestors even after the wrapper has been moved
      if (!overlay && event.composedPath().indexOf(wrapp) === -1) close();
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && wrapp.classList.contains('dgwt-wcas-layout-icon-open')) close();
    });
    window.addEventListener('resize', function () {
      // the on-screen keyboard also fires resize, so only react when the width crosses the layout
      if (!wrapp.classList.contains('dgwt-wcas-layout-icon-open')) return;
      var small = window.innerWidth <= OVERLAY_MAX_WIDTH;
      if (small !== Boolean(overlay)) close();
      else if (!small) place();
    });
  });

  /* ---------- Sliders (native scrolling, reuses the theme's slider class names) ---------- */
  function arrow(direction, label) {
    var button = el('button', 'flickity-button flickity-prev-next-button ' + direction);
    button.type = 'button';
    button.setAttribute('aria-label', label);
    var flip = direction === 'next' ? ' transform="translate(100 100) rotate(180)"' : '';
    button.innerHTML = '<svg class="flickity-button-icon" viewBox="0 0 100 100"><path class="arrow"' + flip +
      ' d="M 10,50 L 60,100 L 70,90 L 30,50 L 70,10 L 60,0 Z"></path></svg>';
    return button;
  }

  function createSlider(root) {
    var options = {};
    try { options = JSON.parse(root.getAttribute('data-flickity-options') || '{}'); } catch (e) { /* defaults */ }

    var slides = Array.prototype.slice.call(root.children);
    if (!slides.length) return null;

    var fade = root.classList.contains('slider-type-fade');
    var viewport = el('div', 'flickity-viewport');
    var track = el('div', 'flickity-slider');
    slides.forEach(function (slide) { track.appendChild(slide); });
    viewport.appendChild(track);
    root.appendChild(viewport);
    root.classList.add('flickity-enabled', fade ? 'fs-fade' : 'fs-scroll');

    var index = 0;
    var listeners = [];

    function notify() { listeners.forEach(function (fn) { fn(index); }); }

    function select(next) {
      index = (next + slides.length) % slides.length;
      slides.forEach(function (slide, i) { slide.classList.toggle('is-selected', i === index); });
      if (!fade) {
        viewport.scrollTo({ left: slides[index].offsetLeft - slides[0].offsetLeft, behavior: 'smooth' });
      }
      notify();
    }

    function page(direction) {
      if (fade) return select(index + direction);
      var max = viewport.scrollWidth - viewport.clientWidth;
      var left = viewport.scrollLeft + direction * viewport.clientWidth;
      if (direction > 0 && viewport.scrollLeft >= max - 2) left = 0;
      if (direction < 0 && viewport.scrollLeft <= 2) left = max;
      viewport.scrollTo({ left: left, behavior: 'smooth' });
    }

    if (options.prevNextButtons !== false && slides.length > 1) {
      var prev = arrow('previous', 'Trước');
      var next = arrow('next', 'Sau');
      prev.addEventListener('click', function () { page(-1); });
      next.addEventListener('click', function () { page(1); });
      root.appendChild(prev);
      root.appendChild(next);
      var updateArrows = function () {
        var fits = !fade && viewport.scrollWidth <= viewport.clientWidth + 2;
        prev.hidden = next.hidden = fits;
      };
      window.addEventListener('resize', updateArrows);
      window.addEventListener('load', updateArrows);
      updateArrows();
    }

    if (!fade) {
      viewport.addEventListener('scroll', function () {
        var closest = 0;
        var best = Infinity;
        slides.forEach(function (slide, i) {
          var distance = Math.abs(slide.offsetLeft - slides[0].offsetLeft - viewport.scrollLeft);
          if (distance < best) { best = distance; closest = i; }
        });
        if (closest !== index) {
          index = closest;
          slides.forEach(function (slide, i) { slide.classList.toggle('is-selected', i === index); });
          notify();
        }
      }, { passive: true });
    }

    slides.forEach(function (slide, i) { slide.classList.toggle('is-selected', i === 0); });
    if (options.autoPlay) {
      var delay = typeof options.autoPlay === 'number' ? options.autoPlay : 3000;
      window.setInterval(function () {
        if (!document.hidden) select(index + 1);
      }, delay);
    }

    return { root: root, slides: slides, select: select, onChange: function (fn) { listeners.push(fn); }, options: options };
  }

  var sliders = $$('.slider').map(createSlider).filter(Boolean);

  /* Product gallery thumbnails drive the main slider. */
  sliders.forEach(function (nav) {
    if (!nav.options.asNavFor) return;
    var main = sliders.filter(function (s) { return s.root.matches(nav.options.asNavFor); })[0];
    if (!main) return;
    function mark(i) {
      nav.slides.forEach(function (slide, n) { slide.classList.toggle('is-nav-selected', n === i); });
    }
    nav.slides.forEach(function (slide, i) {
      slide.addEventListener('click', function () { main.select(i); mark(i); });
    });
    main.onChange(mark);
  });

  /* ---------- Product image zoom ---------- */
  $$('.woocommerce-product-gallery__image > a').forEach(function (link) {
    link.addEventListener('click', function (event) {
      event.preventDefault();
      var image = el('img', 'fs-zoom');
      image.src = link.getAttribute('href');
      image.alt = (link.querySelector('img') || {}).alt || '';
      openPopup(image, { opener: link });
    });
  });
  $$('.zoom-button').forEach(function (button) {
    button.addEventListener('click', function (event) {
      event.preventDefault();
      var gallery = button.closest('.product-images');
      var link = gallery && ($('.woocommerce-product-gallery__image.is-selected > a', gallery) ||
        $('.woocommerce-product-gallery__image > a', gallery));
      if (link) link.click();
    });
  });

  /* ---------- Tabs ---------- */
  $$('.tabbed-content').forEach(function (group) {
    var tabs = $$('.tabs > li', group);
    tabs.forEach(function (tab) {
      var link = $('a', tab);
      if (!link) return;
      link.addEventListener('click', function (event) {
        event.preventDefault();
        var panel = document.getElementById((link.getAttribute('href') || '').slice(1));
        if (!panel) return;
        tabs.forEach(function (other) { other.classList.toggle('active', other === tab); });
        $$('.tab-panels > .panel', group).forEach(function (p) { p.classList.toggle('active', p === panel); });
      });
    });
  });

  /* ---------- Accordion ---------- */
  $$('.accordion-title').forEach(function (title) {
    var content = title.nextElementSibling;
    if (!content) return;
    title.setAttribute('aria-expanded', 'false');
    title.addEventListener('click', function (event) {
      event.preventDefault();
      var open = title.classList.toggle('active');
      content.style.display = open ? 'block' : 'none';
      title.setAttribute('aria-expanded', String(open));
    });
  });

  /* ---------- Quantity buttons ---------- */
  $$('.quantity').forEach(function (box) {
    var input = $('input[type="number"]', box);
    if (!input) return;
    $$('.minus, .plus', box).forEach(function (button) {
      button.addEventListener('click', function () {
        var step = Number(input.step) || 1;
        var min = Number(input.min) || 1;
        var value = Number(input.value) || min;
        input.value = Math.max(min, value + (button.classList.contains('plus') ? step : -step));
      });
    });
  });

  /* ---------- Forms have no back end on a static site ---------- */
  $$('form[data-static-form]').forEach(function (form) {
    form.addEventListener('submit', function (event) { event.preventDefault(); });
  });

  /* ---------- Sticky header and back-to-top ---------- */
  var wrapper = $('#header .header-wrapper');
  var header = $('#header');
  var toTop = $('#top-link');
  // A transparent header (homepage) gets its menu background back while stuck.
  var transparent = header && header.classList.contains('transparent');

  function onScroll() {
    var y = window.pageYOffset;
    if (wrapper && header && header.classList.contains('has-sticky')) {
      var stuck = wrapper.classList.contains('stuck');
      if (!stuck && y > header.offsetHeight + 100) {
        header.style.minHeight = header.offsetHeight + 'px';
        wrapper.classList.add('stuck');
        if (transparent) header.classList.remove('transparent');
      } else if (stuck && y <= 100) {
        wrapper.classList.remove('stuck');
        if (transparent) header.classList.add('transparent');
        header.style.minHeight = '';
      }
    }
    if (toTop) toTop.classList.toggle('active', y > 600);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  if (toTop) {
    toTop.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });
  }
}());
