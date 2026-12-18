/* ============================================================
   Tutorial — 初回オンボーディング
   初めての利用者にアプリの目的と機能・操作を案内する。
   設定 → アプリについて から再表示可能。
   ============================================================ */
(function() {

  const SLIDES = [
    {
      title: 'ようこそ！\n北方領土ステータスへ',
      body: window.Cloud?.enabled
        ? '北方四島の地理や歴史をクイズで学ぶアプリです。' +
          (window.HOPPO_CLOUD_CONFIG?.liffId ? 'LINEまたはメールアドレス' : 'メールアドレス') +
          'でログインすると、クイズに挑戦して学習記録を残せます。メールで新規登録する場合は、届いた確認リンクを開いてください。'
        : '北方領土のことをクイズで楽しく学べるアプリです。現在は画面のプレビューで、登録・利用者同士の通信は準備中です。マスコットの「しろくまくん」が案内します。',
      mascot: true
    },
    {
      icon: 'document',
      title: 'クイズで学ぶ',
      get body() {
        const quizzes = window.QUIZZES;
        const count = quizzes.reduce((sum, quiz) => sum + quiz.questions.length, 0);
        if (!count) return '現在、公開中のクイズはありません。ホームの四島の写真から、各島の紹介をご覧ください。';
        return `${quizzes.length}コース・全${count}問。回答後は解説と出典を確認できます。` +
          (window.Cloud?.enabled ? '同じ版のクイズに再挑戦すると、自己ベストを更新した分だけポイントが増えます。' : '');
      }
    },
    {
      icon: 'pin',
      title: 'QR読み取りとスタンプ',
      body: window.Stamps?.paused
        ? 'イベント会場のQRコードを読み取ると参加ポイントを獲得できます。スタンプ画面には利用記念スタンプがあり、ご当地スタンプの配布は準備中です。'
        : 'イベント会場や北方領土ゆかりの地で、QRコードを読み取るとポイントやスタンプを獲得できます。集めたスタンプは「スタンプ」タブで確認できます。'
    },
    {
      icon: 'gift',
      title: window.Shop?.paused ? 'ショップ' : 'ポイントでお買い物',
      body: window.Shop?.paused
        ? 'グッズのポイント交換や、根室市のふるさと納税をご案内するショップは準備中です。'
        : window.Cloud?.enabled
        ? 'グッズのポイント交換・配送・送料決済は準備中です。「ふるさと納税」タブからは、根室市の返礼品や外部の寄附サイトを確認できます。寄附の申込みや支払いはリンク先で行います。'
        : '「ショップ」はグッズ交換の画面プレビューです。実際の商品発送や送料決済は行われません。「ふるさと納税」タブでは根室市の外部寄附サイトを案内しています。'
    },
    {
      icon: 'license',
      title: 'ランクアップ＆着せ替え',
      body: '累計ポイントに応じてライセンスのランクが上がります。設定で推しの島を選び、着せ替えを有効にすると、島ごとのテーマカラーを楽しめます。'
    },
    {
      icon: 'medal',
      title: 'ランキング＆フレンド',
      body: window.Cloud?.enabled
        ? 'ランキングへの参加は任意です。参加するとニックネームや累計ポイントなどが他の利用者に表示されます。DMは参加者のうち、双方が18歳以上で利用を有効にし、相互フォローしている場合に使えます。'
        : '利用者同士のランキング・フォロー・DMは、本番のログイン接続後に利用できます。現在のプレビューに架空の競争相手や自動返信はありません。'
    }
  ];

  let idx = 0;
  let hideTimer;
  let returnFocus;

  function el(id) { return document.getElementById(id); }

  function renderSlide() {
    const s = SLIDES[idx];
    const iconEl = el('tutIcon');
    const titleEl = el('tutTitle');
    const bodyEl = el('tutBody');
    const mascotEl = el('tutMascot');
    const card = el('tutCard');

    if (s.icon) iconEl.querySelector('use').setAttribute('href', '#i-' + s.icon);
    if (titleEl) titleEl.textContent = s.title;
    if (bodyEl) bodyEl.textContent = s.body;
    if (mascotEl) mascotEl.hidden = !s.mascot;
    if (iconEl) iconEl.hidden = !!s.mascot;

    // dots
    const dots = el('tutDots');
    if (dots) {
      dots.innerHTML = SLIDES.map((_, i) =>
        `<span class="tut-dot ${i === idx ? 'active' : ''}"></span>`).join('');
    }

    // buttons
    const next = el('tutNextBtn');
    if (next) next.textContent = idx === SLIDES.length - 1 ? 'はじめる！' : '次へ';
    const skip = el('tutSkipBtn');
    if (skip) skip.hidden = idx === SLIDES.length - 1;
    const prev = el('tutPrevBtn');
    if (prev) prev.style.visibility = idx === 0 ? 'hidden' : 'visible';

    // re-trigger slide-in animation
    if (card) {
      card.scrollTop = 0;
      card.classList.remove('tut-anim');
      void card.offsetWidth;
      card.classList.add('tut-anim');
    }
  }

  function show(force = false) {
    if (!force && Store.getFlag('tutorialSeen')) return;
    const overlay = el('tutorialOverlay');
    if (!overlay || overlay.classList.contains('show') || document.querySelector('.modal-layer:not([hidden])')) return;
    clearTimeout(hideTimer);
    hideTimer = null;
    returnFocus = document.activeElement;
    idx = 0;
    renderSlide();
    overlay.hidden = false;
    requestAnimationFrame(() => {
      if (overlay.hidden || hideTimer) return;
      overlay.classList.add('show');
      el('tutNextBtn').focus({ preventScroll: true });
    });
    document.body.classList.add('no-scroll');
  }

  function hide() {
    const overlay = el('tutorialOverlay');
    if (!overlay || overlay.hidden || hideTimer) return;
    overlay.classList.remove('show');
    hideTimer = setTimeout(() => {
      hideTimer = null;
      overlay.hidden = true;
      if (!document.querySelector('.modal-layer:not([hidden])')) {
        document.body.classList.remove('no-scroll');
        returnFocus?.focus({ preventScroll: true });
      }
    }, 350);
    Store.setFlag('tutorialSeen', true);
  }

  function next() {
    if (idx >= SLIDES.length - 1) { hide(); return; }
    idx++;
    renderSlide();
  }

  function prev() {
    if (idx <= 0) return;
    idx--;
    renderSlide();
    if (idx === 0) el('tutNextBtn').focus({ preventScroll: true });
  }

  function bind() {
    el('tutorialOverlay').addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        hide();
      }
      if (event.key === 'Tab') {
        const first = idx === 0 ? el('tutNextBtn') : el('tutPrevBtn');
        const last = idx === SLIDES.length - 1 ? el('tutNextBtn') : el('tutSkipBtn');
        if (event.target === (event.shiftKey ? first : last)) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        }
      }
    });
    const nextBtn = el('tutNextBtn');
    const prevBtn = el('tutPrevBtn');
    const skipBtn = el('tutSkipBtn');
    if (nextBtn) nextBtn.addEventListener('click', next);
    if (prevBtn) prevBtn.addEventListener('click', prev);
    if (skipBtn) skipBtn.addEventListener('click', () => {
      if (confirm('チュートリアルをスキップしますか？\n（設定からいつでも見直せます）')) hide();
    });
  }

  function init(autoShow = true) {
    bind();
    // 初回のみ、ローダー後に少し置いて表示
    if (autoShow) setTimeout(() => {
      if (el('authModal').hidden && !window.Cloud?.user) show(false);
    }, 1100);
  }

  window.Tutorial = { init, show };
})();
