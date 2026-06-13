/* ============================================================
   青空サービス — スクリプト（依存ライブラリなし）
   1. 料金シミュレーター
   2. 見積もりフォーム（送信中・成功・失敗の3状態）
   3. ヘッダー・ハンバーガー・スクロール出現・固定CTA
   4. 実績数字のカウントアップ
   ============================================================ */
(function () {
  'use strict';

  /* ============================================================
     料金表（ここを書き換えるだけで単価変更できます）
     ------------------------------------------------------------
     firstUnit   : 1台目の基本料金
     addUnit     : 2台目以降の1台あたり料金
     robotUnit   : お掃除機能付き1台あたりの追加料金
     outdoorUnit : 室外機洗浄の1台あたり料金（全台に適用）
     coatUnit    : 防カビコートの1台あたり料金（全台に適用）
     weekendRate : 土日祝の割増率（0.10 = +10%）
     maxUnits    : 受付可能な最大台数
     ============================================================ */
  var PRICE = {
    firstUnit: 12000,
    addUnit: 10000,
    robotUnit: 6000,
    outdoorUnit: 3000,
    coatUnit: 2000,
    weekendRate: 0.10,
    maxUnits: 8
  };

  /* ---- 1. 料金シミュレーター ---- */
  var state = { units: 1, robots: 0 };

  var el = {
    unitCount: document.getElementById('unitCount'),
    unitMinus: document.getElementById('unitMinus'),
    unitPlus: document.getElementById('unitPlus'),
    robotCount: document.getElementById('robotCount'),
    robotMinus: document.getElementById('robotMinus'),
    robotPlus: document.getElementById('robotPlus'),
    optOutdoor: document.getElementById('optOutdoor'),
    optCoat: document.getElementById('optCoat'),
    optWeekend: document.getElementById('optWeekend'),
    total: document.getElementById('simTotal'),
    breakdown: document.getElementById('simBreakdown'),
    simSubmit: document.getElementById('simSubmit')
  };

  function yen(n) { return n.toLocaleString('ja-JP'); }

  // 内訳と合計を計算する（戻り値: {rows, total}）
  function calc() {
    var rows = [];
    var base = PRICE.firstUnit + (state.units - 1) * PRICE.addUnit;
    rows.push({ label: 'エアコンクリーニング ' + state.units + '台', amount: base });

    if (state.robots > 0) {
      rows.push({ label: 'お掃除機能付き ' + state.robots + '台', amount: state.robots * PRICE.robotUnit });
    }
    if (el.optOutdoor.checked) {
      rows.push({ label: '室外機洗浄 ' + state.units + '台', amount: state.units * PRICE.outdoorUnit });
    }
    if (el.optCoat.checked) {
      rows.push({ label: '防カビ・抗菌コート ' + state.units + '台', amount: state.units * PRICE.coatUnit });
    }

    var subtotal = rows.reduce(function (sum, r) { return sum + r.amount; }, 0);
    var total = subtotal;
    if (el.optWeekend.checked) {
      var extra = Math.round(subtotal * PRICE.weekendRate);
      rows.push({ label: '土日祝割増（+10%）', amount: extra });
      total = subtotal + extra;
    }
    return { rows: rows, total: total };
  }

  // 合計金額を数字が転がるアニメーションで更新
  // ・連続入力時は前のアニメーションを必ず打ち切る（表示の競合防止）
  // ・タブが非表示の時はrequestAnimationFrameが止まるため即時反映する
  var prevTotal = 0;
  var totalAnimId = null;
  function animateTotal(to) {
    var from = prevTotal;
    prevTotal = to;
    if (totalAnimId) { cancelAnimationFrame(totalAnimId); totalAnimId = null; }
    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || from === to || document.hidden) {
      el.total.textContent = yen(to);
      el.total.classList.remove('is-bump');
      return;
    }
    var start = null;
    var DUR = 350;
    el.total.classList.add('is-bump');
    function tick(ts) {
      if (!start) start = ts;
      var p = Math.min((ts - start) / DUR, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      el.total.textContent = yen(Math.round(from + (to - from) * eased));
      if (p < 1) { totalAnimId = requestAnimationFrame(tick); }
      else { totalAnimId = null; el.total.classList.remove('is-bump'); }
    }
    totalAnimId = requestAnimationFrame(tick);
  }

  function render() {
    // お掃除機能付き台数は総台数を超えない
    if (state.robots > state.units) state.robots = state.units;

    el.unitCount.textContent = state.units;
    el.robotCount.textContent = state.robots;
    el.unitMinus.disabled = state.units <= 1;
    el.unitPlus.disabled = state.units >= PRICE.maxUnits;
    el.robotMinus.disabled = state.robots <= 0;
    el.robotPlus.disabled = state.robots >= state.units;

    var result = calc();
    animateTotal(result.total);

    el.breakdown.innerHTML = '';
    result.rows.forEach(function (r) {
      var li = document.createElement('li');
      var name = document.createElement('span');
      name.textContent = r.label;
      var amount = document.createElement('b');
      amount.textContent = '¥' + yen(r.amount);
      li.appendChild(name);
      li.appendChild(amount);
      el.breakdown.appendChild(li);
    });
    var totalLi = document.createElement('li');
    totalLi.className = 'bd-total';
    totalLi.innerHTML = '<span>合計（税込）</span>';
    var totalB = document.createElement('b');
    totalB.textContent = '¥' + yen(result.total);
    totalLi.appendChild(totalB);
    el.breakdown.appendChild(totalLi);
  }

  el.unitMinus.addEventListener('click', function () { state.units--; render(); });
  el.unitPlus.addEventListener('click', function () { state.units++; render(); });
  el.robotMinus.addEventListener('click', function () { state.robots--; render(); });
  el.robotPlus.addEventListener('click', function () { state.robots++; render(); });
  [el.optOutdoor, el.optCoat, el.optWeekend].forEach(function (c) {
    c.addEventListener('change', render);
  });
  render();

  /* ---- シミュレーター内容をフォームに自動転記 ---- */
  var MARK_START = '【シミュレーター選択内容】';
  var MARK_END = '【ここまで自動入力】';
  el.simSubmit.addEventListener('click', function () {
    var result = calc();
    var lines = [MARK_START];
    result.rows.forEach(function (r) { lines.push('・' + r.label + '：¥' + yen(r.amount)); });
    lines.push('概算合計：¥' + yen(result.total) + '（税込）');
    lines.push(MARK_END);
    var block = lines.join('\n');

    document.getElementById('fSimData').value = block.replace(/\n/g, ' / ');
    var msg = document.getElementById('fMessage');
    // 以前の自動入力ブロックがあれば置き換え、なければ先頭に挿入
    var re = new RegExp(MARK_START + '[\\s\\S]*?' + MARK_END);
    if (re.test(msg.value)) {
      msg.value = msg.value.replace(re, block);
    } else {
      msg.value = block + (msg.value ? '\n\n' + msg.value : '\n\n');
    }
    // 「転記しました」を視覚で伝える（トースト＋入力欄の一瞬のハイライト）
    showSimToast('概算 ¥' + yen(result.total) + ' をフォームに入力しました');
    msg.classList.remove('is-flash');
    void msg.offsetWidth; // リフローでアニメーションを再起動
    msg.classList.add('is-flash');
  });

  // 自動転記の確認トースト
  function showSimToast(text) {
    var toast = document.getElementById('simToast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'simToast';
      toast.className = 'sim-toast';
      toast.setAttribute('role', 'status');
      document.body.appendChild(toast);
    }
    toast.textContent = '✓ ' + text;
    toast.classList.remove('is-show');
    void toast.offsetWidth;
    toast.classList.add('is-show');
    clearTimeout(showSimToast._t);
    showSimToast._t = setTimeout(function () { toast.classList.remove('is-show'); }, 2600);
  }

  /* ---- 2. フォーム（3状態UI／デモは擬似送信） ----
     本番でFormspreeを使う場合:
     1. https://formspree.io でフォームを作成しエンドポイントURLを取得
     2. 下の fakeSubmit() を以下に差し替える:
        return fetch('https://formspree.io/f/XXXXXXXX', {
          method: 'POST',
          headers: { 'Accept': 'application/json' },
          body: new FormData(form)
        }).then(function(res){ if(!res.ok) throw new Error('send failed'); });
  ------------------------------------------------------ */
  var form = document.getElementById('contactForm');
  var formError = document.getElementById('formError');
  var formDone = document.getElementById('formDone');

  function fakeSubmit() {
    return new Promise(function (resolve) { setTimeout(resolve, 1200); });
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();

    // 必須チェック
    var invalid = false;
    form.querySelectorAll('[required]').forEach(function (input) {
      var bad = !input.value.trim() ||
        (input.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.value));
      input.classList.toggle('is-invalid', bad);
      if (bad) invalid = true;
    });
    formError.hidden = !invalid;
    if (invalid) return;

    // 送信中 → 成功 / 失敗
    form.classList.add('is-sending');
    fakeSubmit()
      .then(function () {
        form.hidden = true;
        formDone.hidden = false;
        formDone.scrollIntoView({ behavior: 'smooth', block: 'center' });
      })
      .catch(function () {
        formError.textContent = '送信に失敗しました。お手数ですが、時間をおいて再度お試しください。';
        formError.hidden = false;
      })
      .finally(function () {
        form.classList.remove('is-sending');
      });
  });

  /* ---- 3. ハンバーガー・スクロール出現・固定CTA ---- */
  var menuBtn = document.getElementById('menuBtn');
  var gnav = document.getElementById('gnav');
  function closeMenu() {
    gnav.classList.remove('is-open');
    menuBtn.setAttribute('aria-expanded', 'false');
  }
  menuBtn.addEventListener('click', function () {
    var open = gnav.classList.toggle('is-open');
    menuBtn.setAttribute('aria-expanded', String(open));
  });
  gnav.addEventListener('click', function (e) {
    if (e.target.closest('a')) closeMenu();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeMenu();
  });

  var reveals = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-shown');
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -12% 0px' });
    reveals.forEach(function (n) { io.observe(n); });
  } else {
    reveals.forEach(function (n) { n.classList.add('is-shown'); });
  }

  var fixedCta = document.getElementById('fixedCta');
  var fv = document.querySelector('.fv');
  var contact = document.getElementById('contact');
  var priceSec = document.getElementById('price');
  if (fixedCta && fv && 'IntersectionObserver' in window) {
    var pastFv = false, inGoal = false;
    function updateCta() {
      var show = pastFv && !inGoal;
      fixedCta.classList.toggle('is-visible', show);
      fixedCta.setAttribute('aria-hidden', String(!show));
      fixedCta.querySelector('a').tabIndex = show ? 0 : -1;
    }
    new IntersectionObserver(function (entries) {
      pastFv = !entries[0].isIntersecting;
      updateCta();
    }, { threshold: 0.1 }).observe(fv);
    // シミュレーター表示中とフォーム表示中は隠す（行き先がすでに見えているため）
    var goals = [priceSec, contact];
    var goalVisible = [false, false];
    goals.forEach(function (sec, i) {
      new IntersectionObserver(function (entries) {
        goalVisible[i] = entries[0].isIntersecting;
        inGoal = goalVisible.some(Boolean);
        updateCta();
      }, { threshold: 0.12 }).observe(sec);
    });
  }

  /* ---- 4. 実績数字のカウントアップ ---- */
  var statNum = document.querySelector('.fv-stat-num');
  if (statNum && 'IntersectionObserver' in window) {
    var target = parseInt(statNum.dataset.count, 10);
    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    new IntersectionObserver(function (entries, obs) {
      if (!entries[0].isIntersecting) return;
      obs.disconnect();
      if (reduced) { statNum.textContent = target.toLocaleString('ja-JP'); return; }
      var start = null, DUR = 1400;
      function tick(ts) {
        if (!start) start = ts;
        var p = Math.min((ts - start) / DUR, 1);
        var eased = 1 - Math.pow(1 - p, 4);
        statNum.textContent = Math.round(target * eased).toLocaleString('ja-JP');
        if (p < 1) requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    }, { threshold: 0.4 }).observe(statNum);
  } else if (statNum) {
    statNum.textContent = parseInt(statNum.dataset.count, 10).toLocaleString('ja-JP');
  }
})();
