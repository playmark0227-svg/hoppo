/* ============================================================
   Shop — grid, purchase, history
   ============================================================ */
(function() {
  const paused = document.documentElement.hasAttribute('data-shop-paused');

  function priceTier(price) {
    if (price < 2500) return 'ENTRY';
    if (price < 7500) return 'NORMAL';
    if (price < 12500) return 'RARE';
    if (price < 20000) return 'EPIC';
    return 'LEGEND';
  }

  function render() {
    const s = Store.get();
    const balanceEl = document.getElementById('shopBalance');
    if (balanceEl) balanceEl.textContent = s.points.toLocaleString();

    const grid = document.getElementById('shopGrid');
    if (grid) {
      const exchangeUnavailable = paused || !!window.Cloud?.enabled;
      grid.innerHTML = window.SHOP_ITEMS.map(item => {
        const owned = Store.ownsItem(item.id);
        const canBuy = s.points >= item.price;
        const state = owned ? 'owned' : (exchangeUnavailable || !canBuy ? 'locked' : '');
        const shortage = item.price - s.points;
        const btnLabel = exchangeUnavailable ? '交換準備中' : owned ? '獲得済' : (canBuy ? '交換する' : `あと ${shortage.toLocaleString()}pt`);
        const accent = item.accent || 'coral';
        return `
          <div class="shop-item ${state}" data-item="${item.id}" data-accent="${accent}">
            <div class="shop-item-img">
              ${item.image ? `<img class="managed-product-image" src="${UI.escapeHtml(item.image)}" alt="${UI.escapeHtml(item.name)}" loading="lazy">` : `<span class="shop-item-emoji">${UI.escapeHtml(item.emoji)}</span>`}
              <span class="shop-item-sticker">${priceTier(item.price)}</span>
            </div>
            <div class="shop-item-name">${UI.escapeHtml(item.name)}</div>
            <div class="shop-item-desc">${UI.escapeHtml(item.desc)}</div>
            <div class="shop-item-foot">
              <span class="shop-item-price"><svg class="icon icon-sm"><use href="#i-star"/></svg> ${item.price.toLocaleString()}pt</span>
              <button class="shop-item-btn" ${exchangeUnavailable || owned || !canBuy ? 'disabled' : ''}
                data-buy="${item.id}">${btnLabel}</button>
            </div>
            ${owned ? '<div class="shop-item-owned-stamp">獲得済</div>' : ''}
          </div>
        `;
      }).join('') || '<p class="content-empty">掲載中の商品はありません。</p>';
      grid.querySelectorAll('[data-buy]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          buy(btn.dataset.buy);
        });
      });
    }

    renderHistory();
  }

  function renderHistory() {
    const ul = document.getElementById('shopHistory');
    if (!ul) return;
    const s = Store.get();
    const purchases = s.history.filter(h => h.type === 'spend').slice(0, 10);
    if (purchases.length === 0) {
      ul.innerHTML = `<li class="shop-history-empty">まだ交換したアイテムはありません</li>`;
      return;
    }
    ul.innerHTML = purchases.map(h => {
      const d = new Date(h.at);
      const date = `${d.getMonth() + 1}/${d.getDate()}`;
      const label = UI.escapeHtml(h.label || '');
      const pts = Number(h.points) || 0;
      return `<li><span>${date} ${label}</span><strong>${pts}pt</strong></li>`;
    }).join('');
  }

  function buy(itemId) {
    if (paused) return;
    if (window.Cloud?.enabled) { UI.toast('実物グッズ交換は準備中です。配送と送料の受付はまだ開始していません。'); return; }
    const item = window.SHOP_ITEMS.find(i => i.id === itemId);
    if (!item) return;
    if (Store.ownsItem(itemId)) {
      UI.toast('既に獲得済みです');
      return;
    }
    const ok = confirm(`「${item.name}」を ${item.price.toLocaleString()}pt で交換しますか？`);
    if (!ok) return;
    const success = Store.spendPoints(item.price, { type: 'spend', label: item.name });
    if (!success) {
      UI.toast('ポイントが足りません…', 'bad');
      return;
    }
    Store.ownItem(itemId);
    UI.confetti({ count: 50 });
    UI.toast(`${item.name} を獲得しました！🎁`, 'good', 2800);
    UI.refreshHeader();
    render();
  }

  /* ---------------- Furusato (ふるさと納税) ---------------- */

  function bindTabs() {
    document.querySelectorAll('[data-shop-tab]').forEach(btn => {
      btn.addEventListener('click', () => switchTab(btn.dataset.shopTab));
    });
  }

  function switchTab(which) {
    if (paused) return;
    document.querySelectorAll('.shop-tab').forEach(t => {
      const active = t.dataset.shopTab === which;
      t.classList.toggle('active', active);
      t.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    const points = document.getElementById('shopPanelPoints');
    const furu   = document.getElementById('shopPanelFurusato');
    if (points && furu) {
      const isPoints = which === 'points';
      points.classList.toggle('active', isPoints);
      furu.classList.toggle('active', !isPoints);
      points.hidden = !isPoints;
      furu.hidden = isPoints;
    }
    if (which === 'furusato') renderFurusato();
  }

  function renderFurusato() {
    const grid = document.getElementById('furusatoGrid');
    if (!grid) return;
    const items = window.NEMURO_FURUSATO || [];
    grid.innerHTML = items.map(item => `
      <div class="furusato-item" data-accent="${item.accent || 'coral'}">
        <div class="furusato-item-img">
          ${item.image ? `<img class="managed-product-image" src="${UI.escapeHtml(item.image)}" alt="${UI.escapeHtml(item.name)}" loading="lazy">` : `<span class="furusato-item-emoji">${UI.escapeHtml(item.emoji)}</span>`}
          <span class="furusato-item-cat">${UI.escapeHtml(item.category)}</span>
        </div>
        <div class="furusato-item-name">${UI.escapeHtml(item.name)}</div>
        <div class="furusato-item-desc">${UI.escapeHtml(item.desc)}</div>
        <div class="furusato-item-foot">
          <span class="furusato-item-amount">寄附 ¥${item.amount.toLocaleString()}〜</span>
          <button class="furusato-item-btn" data-furusato="${item.id}">詳細</button>
        </div>
      </div>
    `).join('') || '<p class="content-empty">掲載中の返礼品情報はありません。</p>';
    grid.querySelectorAll('[data-furusato]').forEach(btn => {
      btn.addEventListener('click', () => openFurusatoDetail(btn.dataset.furusato));
    });
  }

  function openFurusatoDetail(itemId) {
    if (paused) return;
    const item = (window.NEMURO_FURUSATO || []).find(i => i.id === itemId);
    if (!item) return;
    const ok = confirm(
      `「${item.name}」\n寄附金額の目安: ¥${item.amount.toLocaleString()}〜\n\n` +
      `${item.desc}\n\n` +
      `公式のふるさと納税ポータルで詳細を確認しますか？`
    );
    if (ok) {
      window.open(item.url || 'https://www.furusato-tax.jp/city/info/01223', '_blank', 'noopener,noreferrer');
    }
  }

  function init() {
    if (paused) {
      document.querySelectorAll('.page-shop .shop-available').forEach(element => { element.inert = true; });
    } else {
      document.querySelector('[aria-describedby="navShopStatus"]')?.removeAttribute('aria-describedby');
      bindTabs();
    }
    render();
  }

  window.Shop = { paused, init, refresh: render, renderFurusato };
})();
