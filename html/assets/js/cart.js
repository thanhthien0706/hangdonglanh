/* Shopping cart for the static site: add to cart, mini cart, cart page and checkout.
   The cart lives in this browser only (localStorage). There is no server, so an order is
   handed to the shop by e-mail (ORDER_EMAIL) and the customer is shown the hotline to confirm. */
(function () {
  'use strict';

  var ORDER_EMAIL = 'info@sacofoods.vn';
  var HOTLINES = [['Kinh Doanh', '0942943800', '0942 943 800'], ['Dịch vụ KH', '0944868800', '0944 868 800']];
  var CART_KEY = 'stf-cart-v1';
  var ORDER_KEY = 'stf-last-order';

  var $ = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };

  /* ---------- storage (private mode or blocked storage must not break the page) ---------- */
  var memory = {};
  function read(store, key) {
    try { return JSON.parse(window[store].getItem(key)); } catch (e) { return memory[store + key] || null; }
  }
  function write(store, key, value) {
    memory[store + key] = value;
    try {
      if (value === null) window[store].removeItem(key);
      else window[store].setItem(key, JSON.stringify(value));
    } catch (e) { /* kept in memory for this page view */ }
  }

  function getCart() {
    var items = read('localStorage', CART_KEY);
    return Array.isArray(items) ? items.filter(function (i) { return i && i.id && i.qty > 0; }) : [];
  }
  function saveCart(items) {
    write('localStorage', CART_KEY, items);
    refreshAll();
  }

  /* ---------- prices ---------- */
  // Tiered price: the highest tier whose minimum quantity is reached (same rule as the original plugin).
  function unitPrice(item) {
    var price = item.price;
    var best = 0;
    Object.keys(item.rules || {}).forEach(function (min) {
      var m = Number(min);
      if (item.qty >= m && m > best) { best = m; price = item.rules[min]; }
    });
    return price;
  }
  function lineTotal(item) { return unitPrice(item) * item.qty; }
  function cartTotal(items) { return items.reduce(function (sum, i) { return sum + lineTotal(i); }, 0); }
  function cartCount(items) { return items.reduce(function (sum, i) { return sum + i.qty; }, 0); }

  function escapeHtml(text) {
    return String(text).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function number(n) { return Math.round(n).toLocaleString('en-US'); }
  function money(n) {
    return '<span class="woocommerce-Price-amount amount"><bdi>' + number(n) +
      '&nbsp;<span class="woocommerce-Price-currencySymbol">VND</span></bdi></span>';
  }
  function parseMoney(text) { return Number(String(text || '').replace(/[^\d]/g, '')) || 0; }

  /* ---------- notices (WooCommerce markup) ---------- */
  function notice(container, type, html) {
    if (!container) return;
    var cls = type === 'error' ? 'woocommerce-error' : 'woocommerce-message';
    // html for errors is a list of <li> items; each gets the theme's alert styling
    container.innerHTML = type === 'error'
      ? '<ul class="' + cls + ' message-wrapper" role="alert">' +
        html.replace(/<li>/g, '<li><div class="message-container container alert-color medium-text-center"><span class="message-icon icon-close"></span> ')
          .replace(/<\/li>/g, '</div></li>') + '</ul>'
      : '<div class="' + cls + ' message-wrapper" role="alert"><div class="message-container container success-color medium-text-center">' +
        '<i class="icon-checkmark"></i> ' + html + '</div></div>';
  }

  /* ---------- header: badge and mini cart ---------- */
  var emptyMiniCart = {};
  $$('.widget_shopping_cart_content').forEach(function (box, i) { emptyMiniCart[i] = box.innerHTML; });

  function renderHeader(items) {
    var count = String(cartCount(items));
    $$('.header-cart-link [data-icon-label]').forEach(function (icon) { icon.setAttribute('data-icon-label', count); });

    $$('.widget_shopping_cart_content').forEach(function (box, i) {
      if (!items.length) { box.innerHTML = emptyMiniCart[i] || ''; return; }
      box.innerHTML =
        '<ul class="woocommerce-mini-cart cart_list product_list_widget">' +
        items.map(function (item) {
          return '<li class="woocommerce-mini-cart-item mini_cart_item">' +
            '<a href="#" class="remove remove_from_cart_button" data-remove="' + escapeHtml(item.id) + '" aria-label="Xóa ' + escapeHtml(item.name) + ' khỏi giỏ hàng">×</a>' +
            '<a href="' + escapeHtml(item.url) + '"><img width="300" height="300" src="' + escapeHtml(item.image) + '" class="attachment-woocommerce_thumbnail size-woocommerce_thumbnail" alt="">' + escapeHtml(item.name) + '</a>' +
            '<span class="quantity">' + item.qty + ' × ' + money(unitPrice(item)) + '</span></li>';
        }).join('') +
        '</ul>' +
        '<p class="woocommerce-mini-cart__total total"><strong>Tạm tính:</strong> ' + money(cartTotal(items)) + '</p>' +
        '<p class="woocommerce-mini-cart__buttons buttons">' +
        '<a href="gio-hang.html" class="button wc-forward">Xem giỏ hàng</a>' +
        '<a href="thanh-toan.html" class="button checkout wc-forward">Thanh toán</a></p>';
    });
  }

  document.addEventListener('click', function (event) {
    var remove = event.target.closest && event.target.closest('[data-remove]');
    if (!remove) return;
    event.preventDefault();
    var id = remove.getAttribute('data-remove');
    saveCart(getCart().filter(function (i) { return i.id !== id; }));
  });

  /* ---------- "added to cart" popup ---------- */
  function showAddedPopup(item, qty, opener) {
    var old = $('.stf-added-wrap');
    if (old) old.close();

    var items = getCart();
    var bg = document.createElement('div');
    bg.className = 'mfp-bg mfp-ready stf-added-bg';
    var wrap = document.createElement('div');
    wrap.className = 'mfp-wrap mfp-ready stf-added-wrap';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');
    wrap.setAttribute('aria-labelledby', 'stf-added-title');
    wrap.tabIndex = -1;
    wrap.innerHTML =
      '<div class="mfp-container"><div class="mfp-content">' +
      '<div class="stf-added-popup">' +
      '<button type="button" class="stf-added-close" aria-label="Đóng">×</button>' +
      '<p class="stf-added-title" id="stf-added-title"><i class="icon-checkmark" aria-hidden="true"></i> Đã thêm vào giỏ hàng</p>' +
      '<div class="stf-added-item">' +
      (item.image ? '<img src="' + escapeHtml(item.image) + '" alt="" width="80" height="80">' : '') +
      '<div><p class="stf-added-name">' + escapeHtml(item.name) + '</p>' +
      '<p class="stf-added-qty">' + qty + ' × ' + money(unitPrice(item)) + '</p></div></div>' +
      '<p class="stf-added-total"><span>Giỏ hàng (' + cartCount(items) + ')</span><strong>' + money(cartTotal(items)) + '</strong></p>' +
      '<div class="stf-added-actions">' +
      '<button type="button" class="button primary is-outline stf-added-continue">Tiếp tục mua hàng</button>' +
      '<a href="gio-hang.html" class="button primary stf-view-cart">Xem giỏ hàng</a>' +
      '</div></div></div></div>';

    function close() {
      document.removeEventListener('keydown', onKey);
      bg.remove();
      wrap.remove();
      document.documentElement.classList.remove('fs-locked');
      if (opener) opener.focus();
    }
    function onKey(event) {
      if (event.key === 'Escape') close();
    }
    wrap.close = close;
    wrap.addEventListener('click', function (event) {
      var t = event.target;
      if (t === wrap || t.classList.contains('mfp-container') || t.closest('.stf-added-close, .stf-added-continue')) close();
    });
    document.addEventListener('keydown', onKey);

    document.body.appendChild(bg);
    document.body.appendChild(wrap);
    document.documentElement.classList.add('fs-locked');
    $('.stf-view-cart', wrap).focus();
  }

  /* ---------- product page: add to cart ---------- */
  var productForm = $('.single-product form.cart');
  if (productForm) {
    productForm.addEventListener('submit', function (event) {
      event.preventDefault();
      var button = $('.single_add_to_cart_button', productForm);
      var qtyInput = $('input.qty', productForm);
      var qty = Math.max(1, Math.floor(Number(qtyInput && qtyInput.value) || 1));
      var table = $('.tiered-pricing-table', productForm);
      var rules = {};
      try { rules = table ? JSON.parse(table.getAttribute('data-price-rules') || '{}') : {}; } catch (e) { rules = {}; }
      var price = table ? Number(table.getAttribute('data-price')) : parseMoney(($('.summary .price .amount') || {}).textContent);
      var image = $('.product-thumbnails img') || $('.woocommerce-product-gallery__image img');
      var name = ($('.product_title') || $('h1')).textContent.trim();
      var slug = location.pathname.split('/').pop().replace(/\.html$/, '') || 'index';

      var items = getCart();
      var item = items.filter(function (i) { return i.id === String(button.value); })[0];
      if (item) item.qty += qty;
      else items.push({ id: String(button.value), name: name, url: slug + '.html', image: image ? image.getAttribute('src') : '', price: price, rules: rules, qty: qty });
      saveCart(items);
      // stay on the product page; header badge and mini cart are already updated
      showAddedPopup(item || items[items.length - 1], qty, button);
    });
  }

  /* ---------- cart page ---------- */
  var cartRoot = $('#stf-cart');

  function renderCart(items) {
    var body = $('.stf-cart-body', cartRoot);
    if (!items.length) {
      body.innerHTML =
        '<div class="text-center pt pb"><div class="woocommerce-notices-wrapper"></div>' +
        '<p class="cart-empty woocommerce-info">Chưa có sản phẩm nào trong giỏ hàng.</p>' +
        '<p class="return-to-shop"><a class="button primary wc-backward" href="san-pham.html">Quay trở lại cửa hàng</a></p></div>';
      return;
    }
    var rows = items.map(function (item) {
      var label = escapeHtml(item.name);
      return '<tr class="woocommerce-cart-form__cart-item cart_item" data-id="' + escapeHtml(item.id) + '">' +
        '<td class="product-remove"><a href="#" class="remove" role="button" data-remove="' + escapeHtml(item.id) + '" aria-label="Xóa ' + label + ' khỏi giỏ hàng">×</a></td>' +
        '<td class="product-thumbnail"><a href="' + escapeHtml(item.url) + '"><img width="300" height="300" src="' + escapeHtml(item.image) + '" class="attachment-woocommerce_thumbnail size-woocommerce_thumbnail" alt="' + label + '"></a></td>' +
        '<td class="product-name" data-title="Sản phẩm"><a href="' + escapeHtml(item.url) + '">' + label + '</a>' +
        '<div class="show-for-small mobile-product-price"><span class="mobile-product-price__qty">' + item.qty + ' x </span>' + money(unitPrice(item)) + '</div></td>' +
        '<td class="product-price" data-title="Giá">' + money(unitPrice(item)) + '</td>' +
        '<td class="product-quantity" data-title="Số lượng"><div class="ux-quantity quantity buttons_added">' +
        '<input type="button" value="-" class="ux-quantity__button ux-quantity__button--minus button minus is-form" aria-label="Giảm số lượng ' + label + '">' +
        '<input type="number" class="input-text qty text" step="1" min="0" value="' + item.qty + '" inputmode="numeric" autocomplete="off" aria-label="Số lượng ' + label + '">' +
        '<input type="button" value="+" class="ux-quantity__button ux-quantity__button--plus button plus is-form" aria-label="Tăng số lượng ' + label + '">' +
        '</div></td>' +
        '<td class="product-subtotal" data-title="Tạm tính">' + money(lineTotal(item)) + '</td></tr>';
    }).join('');
    var total = money(cartTotal(items));
    body.innerHTML =
      '<div class="woocommerce row row-large row-divided">' +
      '<div class="col large-7 pb-0 cart-auto-refresh">' +
      '<form class="woocommerce-cart-form"><div class="cart-wrapper sm-touch-scroll">' +
      '<table class="shop_table shop_table_responsive cart woocommerce-cart-form__contents" cellspacing="0"><thead><tr>' +
      '<th class="product-remove"><span class="screen-reader-text">Xóa sản phẩm</span></th>' +
      '<th class="product-thumbnail"><span class="screen-reader-text">Ảnh thu nhỏ</span></th>' +
      '<th class="product-name">Sản phẩm</th><th class="product-price">Giá</th><th class="product-quantity">Số lượng</th><th class="product-subtotal">Tạm tính</th>' +
      '</tr></thead><tbody>' + rows +
      '<tr><td colspan="6" class="actions clear"><div class="continue-shopping pull-left text-left">' +
      '<a class="button-continue-shopping button primary is-outline" href="san-pham.html"><span aria-hidden="true">←</span> Tiếp tục xem sản phẩm</a></div>' +
      '<button type="submit" class="button primary mt-0 pull-left small" name="update_cart">Cập nhật giỏ hàng</button></td></tr>' +
      '</tbody></table></div></form></div>' +
      '<div class="cart-collaterals large-5 col pb-0"><div class="cart-sidebar col-inner"><div class="cart_totals">' +
      '<table cellspacing="0"><thead><tr><th class="product-name" colspan="2">Tổng cộng giỏ hàng</th></tr></thead></table>' +
      '<h2>Tổng cộng giỏ hàng</h2>' +
      '<table cellspacing="0" class="shop_table shop_table_responsive"><tbody>' +
      '<tr class="cart-subtotal"><th>Tạm tính</th><td data-title="Tạm tính">' + total + '</td></tr>' +
      '<tr class="order-total"><th>Tổng</th><td data-title="Tổng"><strong>' + total + '</strong></td></tr>' +
      '</tbody></table>' +
      '<div class="wc-proceed-to-checkout"><a href="thanh-toan.html" class="checkout-button button alt wc-forward">Tiến hành thanh toán</a></div>' +
      '</div></div></div></div>';
  }

  function applyQuantities() {
    var items = getCart();
    $$('tr.cart_item', cartRoot).forEach(function (row) {
      var item = items.filter(function (i) { return i.id === row.getAttribute('data-id'); })[0];
      if (item) item.qty = Math.max(0, Math.floor(Number($('input.qty', row).value) || 0));
    });
    saveCart(items.filter(function (i) { return i.qty > 0; }));
  }

  if (cartRoot) {
    cartRoot.addEventListener('click', function (event) {
      var step = event.target.closest('.minus, .plus');
      if (!step) return;
      var input = $('input.qty', step.closest('.quantity'));
      input.value = Math.max(0, (Number(input.value) || 0) + (step.classList.contains('plus') ? 1 : -1));
      applyQuantities();
    });
    cartRoot.addEventListener('change', function (event) {
      if (event.target.matches('input.qty')) applyQuantities();
    });
    cartRoot.addEventListener('submit', function (event) {
      event.preventDefault();
      applyQuantities();
    });
  }

  /* ---------- checkout page ---------- */
  var checkoutRoot = $('#stf-checkout');
  var checkoutForm = checkoutRoot && $('form.checkout', checkoutRoot);

  function renderReview(items) {
    var tbody = $('#order_review tbody', checkoutRoot);
    tbody.innerHTML = items.map(function (item) {
      return '<tr class="cart_item"><td class="product-name">' + escapeHtml(item.name) +
        '&nbsp;<strong class="product-quantity">×&nbsp;' + item.qty + '</strong></td>' +
        '<td class="product-total">' + money(lineTotal(item)) + '</td></tr>';
    }).join('');
    var total = money(cartTotal(items));
    $('#order_review tfoot', checkoutRoot).innerHTML =
      '<tr class="cart-subtotal"><th>Tạm tính</th><td>' + total + '</td></tr>' +
      '<tr class="order-total"><th>Tổng</th><td><strong>' + total + '</strong></td></tr>';
  }

  function renderCheckout(items) {
    if (!$('.stf-order-received', checkoutRoot).hidden) return;
    var empty = $('.stf-checkout-empty', checkoutRoot);
    checkoutForm.hidden = !items.length;
    empty.hidden = !!items.length;
    if (!items.length) {
      empty.innerHTML = '<div class="text-center pt pb"><p class="cart-empty woocommerce-info">Chưa có sản phẩm nào trong giỏ hàng.</p>' +
        '<p class="return-to-shop"><a class="button primary wc-backward" href="san-pham.html">Quay trở lại cửa hàng</a></p></div>';
      return;
    }
    renderReview(items);
  }

  var HCM = 'HOCHIMINH';
  function syncWardField() {
    var state = $('#billing_state', checkoutForm);
    var select = $('#billing_city', checkoutForm);
    var text = $('#billing_city_text', checkoutForm);
    // the ward list shipped with the page is the one for Ho Chi Minh City; other provinces type it in
    var useList = state.value === HCM || state.value === '';
    select.hidden = !useList;
    select.disabled = !useList;
    text.hidden = useList;
    text.disabled = useList;
  }

  function fieldValue(id) {
    var el = $('#' + id, checkoutForm);
    return el && !el.disabled ? el.value.trim() : '';
  }

  function validate() {
    var errors = [];
    var ward = fieldValue('billing_city') || fieldValue('billing_city_text');
    var checks = [
      ['billing_last_name', 'Họ và tên', fieldValue('billing_last_name')],
      ['billing_phone', 'Số điện thoại', fieldValue('billing_phone')],
      ['billing_email', 'Địa chỉ email', fieldValue('billing_email')],
      ['billing_state', 'Tỉnh/Thành phố', fieldValue('billing_state')],
      ['billing_city', 'Phường/Xã', ward],
      ['billing_address_1', 'Địa chỉ', fieldValue('billing_address_1')]
    ];
    $$('.form-row', checkoutForm).forEach(function (row) { row.classList.remove('woocommerce-invalid'); });
    checks.forEach(function (c) {
      if (!c[2]) errors.push([c[0], '<strong>' + c[1] + '</strong> là mục bắt buộc.']);
    });
    var phone = fieldValue('billing_phone').replace(/[\s.-]/g, '');
    if (phone && !/^(0|\+84)\d{9,10}$/.test(phone)) errors.push(['billing_phone', '<strong>Số điện thoại</strong> không hợp lệ.']);
    var email = fieldValue('billing_email');
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push(['billing_email', '<strong>Địa chỉ email</strong> không hợp lệ.']);
    errors.forEach(function (e) { $('#' + e[0] + '_field', checkoutForm).classList.add('woocommerce-invalid'); });
    return errors;
  }

  function orderText(order) {
    var lines = ['ĐƠN HÀNG ' + order.code + ' – ' + order.date, '', 'Sản phẩm:'];
    order.items.forEach(function (i) {
      lines.push('- ' + i.name + ' × ' + i.qty + ' Kg: ' + number(unitPrice(i)) + ' VND/Kg = ' + number(lineTotal(i)) + ' VND');
    });
    lines.push('Tổng: ' + number(order.total) + ' VND', '');
    lines.push('Họ và tên: ' + order.customer.name, 'Số điện thoại: ' + order.customer.phone, 'Email: ' + order.customer.email);
    lines.push('Địa chỉ: ' + [order.customer.address, order.customer.ward, order.customer.province].join(', '));
    lines.push('Thanh toán: ' + order.payment);
    if (order.customer.note) lines.push('Ghi chú: ' + order.customer.note);
    return lines.join('\n');
  }

  function mailtoLink(order) {
    return 'mailto:' + ORDER_EMAIL + '?subject=' + encodeURIComponent('Đơn hàng ' + order.code) + '&body=' + encodeURIComponent(orderText(order));
  }

  function renderReceived(order) {
    var box = $('.stf-order-received', checkoutRoot);
    checkoutForm.hidden = true;
    $('.stf-checkout-empty', checkoutRoot).hidden = true;
    box.hidden = false;
    box.innerHTML =
      '<div class="row"><div class="large-7 col"><div class="woocommerce-order">' +
      '<p class="woocommerce-notice woocommerce-notice--success woocommerce-thankyou-order-received">Đơn hàng của bạn đã được tạo. ' +
      'Hãy <strong>gửi email đơn hàng</strong> hoặc <strong>gọi hotline</strong> để Sài Thành Foods xác nhận đơn.</p>' +
      '<p><a class="button primary" href="' + escapeHtml(mailtoLink(order)) + '">Gửi email đơn hàng</a> ' +
      HOTLINES.map(function (h) { return '<a class="button secondary" href="tel:' + h[1] + '">' + h[0] + ': ' + h[2] + '</a>'; }).join(' ') + '</p>' +
      '<ul class="woocommerce-order-overview woocommerce-thankyou-order-details order_details">' +
      '<li class="woocommerce-order-overview__order order">Mã đơn hàng: <strong>' + escapeHtml(order.code) + '</strong></li>' +
      '<li class="woocommerce-order-overview__date date">Ngày: <strong>' + escapeHtml(order.date) + '</strong></li>' +
      '<li class="woocommerce-order-overview__total total">Tổng cộng: <strong>' + money(order.total) + '</strong></li>' +
      '<li class="woocommerce-order-overview__payment-method method">Phương thức thanh toán: <strong>' + escapeHtml(order.payment) + '</strong></li>' +
      '</ul></div></div>' +
      '<div class="large-5 col"><div class="col-inner has-border"><h3>Chi tiết đơn hàng</h3>' +
      '<table class="shop_table order_details"><tbody>' +
      order.items.map(function (i) {
        return '<tr><td>' + escapeHtml(i.name) + ' <strong>× ' + i.qty + '</strong></td><td>' + money(lineTotal(i)) + '</td></tr>';
      }).join('') +
      '</tbody><tfoot><tr><th>Tổng</th><td><strong>' + money(order.total) + '</strong></td></tr></tfoot></table>' +
      '<p><strong>Giao đến:</strong> ' + escapeHtml(order.customer.name) + ', ' + escapeHtml(order.customer.phone) + '<br>' +
      escapeHtml([order.customer.address, order.customer.ward, order.customer.province].join(', ')) + '</p>' +
      '</div></div></div>';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  if (checkoutForm) {
    $('#billing_state', checkoutForm).addEventListener('change', syncWardField);
    syncWardField();

    $$('input[name="payment_method"]', checkoutForm).forEach(function (radio) {
      radio.addEventListener('change', function () {
        $$('.payment_box', checkoutForm).forEach(function (box) {
          box.hidden = !box.classList.contains('payment_method_' + radio.value) || !radio.checked;
        });
      });
    });

    checkoutForm.addEventListener('submit', function (event) {
      event.preventDefault();
      var notices = $('.woocommerce-notices-wrapper', checkoutRoot);
      var items = getCart();
      if (!items.length) return renderCheckout(items);
      var errors = validate();
      if (errors.length) {
        notice(notices, 'error', errors.map(function (e) { return '<li>' + e[1] + '</li>'; }).join(''));
        notices.scrollIntoView({ behavior: 'smooth', block: 'start' });
        $('#' + errors[0][0], checkoutForm).focus({ preventScroll: true });
        return;
      }
      notices.innerHTML = '';
      var state = $('#billing_state', checkoutForm);
      var ward = $('#billing_city', checkoutForm);
      var now = new Date();
      var payment = $('input[name="payment_method"]:checked', checkoutForm);
      var order = {
        code: 'STF' + now.getTime().toString().slice(-8),
        date: now.toLocaleDateString('vi-VN'),
        items: items,
        total: cartTotal(items),
        payment: payment ? $('label[for="' + payment.id + '"]', checkoutForm).textContent.trim() : '',
        customer: {
          name: fieldValue('billing_last_name'),
          phone: fieldValue('billing_phone'),
          email: fieldValue('billing_email'),
          province: state.options[state.selectedIndex].text,
          ward: ward.disabled ? fieldValue('billing_city_text') : ward.options[ward.selectedIndex].text,
          address: fieldValue('billing_address_1'),
          note: fieldValue('order_comments')
        }
      };
      write('sessionStorage', ORDER_KEY, order);
      write('localStorage', CART_KEY, []);
      renderReceived(order);
      refreshAll();
      // opens the customer's e-mail app with the order filled in
      window.location.href = mailtoLink(order);
    });
  }

  /* ---------- keep every view in sync, also across tabs ---------- */
  function refreshAll() {
    var items = getCart();
    renderHeader(items);
    if (cartRoot) renderCart(items);
    if (checkoutForm) renderCheckout(items);
  }
  window.addEventListener('storage', function (event) {
    if (event.key === CART_KEY) refreshAll();
  });
  refreshAll();
}());
