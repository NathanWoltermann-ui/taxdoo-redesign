/* ============================================================
   TAXDOO — Konzept-Redesign 2026
   GSAP (ScrollTrigger, SplitText) + Lenis + Canvas-Datenstrom
   ============================================================ */
(function () {
  'use strict';

  var prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hasGsap = typeof gsap !== 'undefined';
  var hasST = typeof ScrollTrigger !== 'undefined';
  var hasSplit = typeof SplitText !== 'undefined';

  if (hasGsap && hasST) gsap.registerPlugin(ScrollTrigger);
  if (hasGsap && hasSplit) gsap.registerPlugin(SplitText);

  var page = document.getElementById('page');
  var nav = document.getElementById('nav');

  /* ---------- Lenis Smooth Scroll ---------- */
  var lenis = null;
  if (!prefersReduced && typeof Lenis !== 'undefined' && hasGsap && hasST) {
    lenis = new Lenis({ autoRaf: false, lerp: 0.11 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(function (time) { lenis.raf(time * 1000); });
    gsap.ticker.lagSmoothing(0);
    window.__lenis = lenis;
  }

  function scrollToTarget(target) {
    if (lenis) {
      lenis.scrollTo(target, { offset: -64, duration: 1.4 });
    } else {
      var el = typeof target === 'string' ? document.querySelector(target) : target;
      if (el) el.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth' });
    }
  }

  /* Anchor links */
  document.querySelectorAll('a[href^="#"]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var href = a.getAttribute('href');
      if (href.length < 2) { e.preventDefault(); return; }
      var el = document.querySelector(href);
      if (!el) return;
      e.preventDefault();
      closeMenu();
      scrollToTarget(el);
    });
  });

  /* ---------- Theme morph (Hintergrund wechselt je Sektion) ---------- */
  var themedSections = document.querySelectorAll('[data-theme]');
  if (hasGsap && hasST) {
    themedSections.forEach(function (sec) {
      if (sec.id === 'page') return;
      ScrollTrigger.create({
        trigger: sec,
        start: 'top 55%',
        end: 'bottom 55%',
        onToggle: function (self) {
          if (self.isActive) page.dataset.theme = sec.dataset.theme;
        }
      });
    });
  }

  /* ---------- Nav: verstecken/zeigen + solide nach Scroll ---------- */
  var lastY = 0;
  function onScrollY(y) {
    nav.classList.toggle('nav--solid', y > 40);
    if (y > lastY && y > 200) nav.classList.add('nav--hidden');
    else nav.classList.remove('nav--hidden');
    lastY = y;
  }
  if (lenis) {
    lenis.on('scroll', function (e) { onScrollY(e.scroll); });
  } else {
    window.addEventListener('scroll', function () { onScrollY(window.scrollY); }, { passive: true });
  }

  /* ---------- Scroll-Progress ---------- */
  if (hasGsap && hasST) {
    gsap.to('.scroll-progress', {
      scaleX: 1,
      ease: 'none',
      scrollTrigger: { trigger: document.body, start: 'top top', end: 'max', scrub: 0.3 }
    });
  }

  /* ---------- Mobile-Menü ---------- */
  var burger = document.getElementById('burger');
  var overlay = document.getElementById('menu-overlay');
  var menuOpen = false;
  var menuTl = null;

  if (hasGsap) {
    menuTl = gsap.timeline({ paused: true });
    menuTl
      .set(overlay, { visibility: 'visible' })
      .to(overlay, { opacity: 1, duration: 0.35, ease: 'power2.out' })
      .from('.menu-links a', { y: 40, opacity: 0, stagger: 0.06, duration: 0.5, ease: 'power3.out' }, '-=0.1')
      .from('.menu-footer', { y: 20, opacity: 0, duration: 0.4 }, '-=0.3');
  }

  function openMenu() {
    menuOpen = true;
    burger.setAttribute('aria-expanded', 'true');
    overlay.setAttribute('aria-hidden', 'false');
    if (lenis) lenis.stop();
    if (menuTl) menuTl.play();
    else { overlay.style.visibility = 'visible'; overlay.style.opacity = '1'; }
  }
  function closeMenu() {
    if (!menuOpen) return;
    menuOpen = false;
    burger.setAttribute('aria-expanded', 'false');
    overlay.setAttribute('aria-hidden', 'true');
    if (lenis) lenis.start();
    if (menuTl) menuTl.reverse();
    else { overlay.style.visibility = 'hidden'; overlay.style.opacity = '0'; }
  }
  burger.addEventListener('click', function () { menuOpen ? closeMenu() : openMenu(); });

  /* ---------- Hero Intro ---------- */
  if (hasGsap && !prefersReduced) {
    var intro = gsap.timeline({ defaults: { ease: 'power4.out' } });
    intro
      .from('.h-line', { yPercent: 115, duration: 1.1, stagger: 0.12, delay: 0.15 })
      .from('.hero .eyebrow', { y: 16, opacity: 0, duration: 0.7 }, '-=0.8')
      .from('.hero-sub', { y: 24, opacity: 0, duration: 0.8 }, '-=0.7')
      .from('.hero-ctas', { y: 24, opacity: 0, duration: 0.8 }, '-=0.6')
      .from('.hero-trust', { opacity: 0, duration: 0.8 }, '-=0.5')
      .from('.ledger', { y: 40, opacity: 0, duration: 1, ease: 'power3.out' }, '-=0.9')
      .from('.hero-scrollhint', { opacity: 0, duration: 0.6 }, '-=0.4');
  }
  /* Durchgestrichenes "30 Tage" aktivieren */
  setTimeout(function () {
    var s = document.querySelector('.strike');
    if (s) s.classList.add('is-on');
  }, prefersReduced ? 0 : 600);

  /* ---------- Canvas: Datenstrom (Kanäle -> ein Fluss) ---------- */
  (function initFlow() {
    var canvas = document.getElementById('flow');
    if (!canvas || prefersReduced) return;
    var ctx = canvas.getContext('2d');
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = 0, h = 0;
    var particles = [];
    var running = false;
    var rafId = null;

    var LANES = [0.18, 0.34, 0.5, 0.66, 0.82];

    function resize() {
      var rect = canvas.parentElement.getBoundingClientRect();
      w = rect.width; h = rect.height;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function spawn(randomX) {
      var lane = LANES[Math.floor(Math.random() * LANES.length)];
      return {
        x: randomX ? Math.random() * w : -10,
        startY: lane * h,
        speed: 0.5 + Math.random() * 1.1,
        wobble: Math.random() * Math.PI * 2,
        wobbleAmp: 4 + Math.random() * 10,
        lime: Math.random() < 0.22,
        size: 1 + Math.random() * 1.6
      };
    }

    function easeInOut(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }

    function draw() {
      ctx.clearRect(0, 0, w, h);
      var targetY = h * 0.52;
      for (var i = 0; i < particles.length; i++) {
        var p = particles[i];
        p.x += p.speed;
        p.wobble += 0.02;
        var t = Math.min(p.x / (w * 0.85), 1);
        var y = p.startY + (targetY - p.startY) * easeInOut(t) + Math.sin(p.wobble) * p.wobbleAmp * (1 - t);
        var alpha = t < 0.05 ? t / 0.05 : (p.x > w * 0.96 ? Math.max(0, 1 - (p.x - w * 0.96) / (w * 0.04)) : 1);
        if (p.lime) ctx.fillStyle = 'rgba(200, 245, 66, ' + (0.65 * alpha) + ')';
        else ctx.fillStyle = 'rgba(150, 170, 210, ' + (0.3 * alpha) + ')';
        ctx.beginPath();
        ctx.arc(p.x, y, p.size, 0, Math.PI * 2);
        ctx.fill();
        if (p.x > w + 12) particles[i] = spawn(false);
      }
      if (running) rafId = requestAnimationFrame(draw);
    }

    function start() {
      if (running) return;
      running = true;
      rafId = requestAnimationFrame(draw);
    }
    function stop() {
      running = false;
      if (rafId) cancelAnimationFrame(rafId);
    }

    resize();
    var count = w < 768 ? 45 : 110;
    for (var i = 0; i < count; i++) particles.push(spawn(true));

    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', function () {
      document.hidden ? stop() : start();
    });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        entries[0].isIntersecting ? start() : stop();
      }, { threshold: 0 }).observe(canvas);
    } else {
      start();
    }
  })();

  /* ---------- Live-Ledger-Feed ---------- */
  (function initLedger() {
    var feed = document.getElementById('ledger-feed');
    var counterEl = document.getElementById('ledger-counter');
    if (!feed) return;

    var counter = 1482;
    var pool = [
      { ch: 'Shopify', desc: 'Bestellung', tag: '19 % USt geprüft', amt: [29, 240], sign: 1 },
      { ch: 'Amazon', desc: 'Bestellung', tag: 'OSS · FR', amt: [19, 180], sign: 1 },
      { ch: 'Amazon', desc: 'FBA-Gebühr', tag: 'automatisch verbucht', amt: [2, 14], sign: -1 },
      { ch: 'eBay', desc: 'Bestellung', tag: '19 % USt geprüft', amt: [15, 120], sign: 1 },
      { ch: 'PayPal', desc: 'Auszahlung', tag: 'Umsätzen zugeordnet', amt: [400, 2400], sign: 1 },
      { ch: 'Kaufland', desc: 'Bestellung', tag: 'OSS · DE', amt: [25, 160], sign: 1 },
      { ch: 'Shopify', desc: 'Erstattung', tag: 'Storno verbucht', amt: [19, 90], sign: -1 },
      { ch: 'Mollie', desc: 'Zahlung', tag: 'gematcht ✓', amt: [50, 600], sign: 1 }
    ];

    function fmt(n) {
      return n.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
    }

    function makeItem() {
      var src = pool[Math.floor(Math.random() * pool.length)];
      var amount = src.amt[0] + Math.random() * (src.amt[1] - src.amt[0]);
      var orderNo = Math.floor(10000 + Math.random() * 89999);
      var li = document.createElement('li');
      li.className = 'ledger-item';
      li.innerHTML =
        '<span class="ledger-ch">' + src.ch + '</span>' +
        '<span class="ledger-desc">' + src.desc + ' #' + orderNo + '<small>' + src.tag + '</small></span>' +
        '<span class="ledger-amount ' + (src.sign > 0 ? 'pos' : 'neg') + '">' +
        (src.sign > 0 ? '+' : '−') + fmt(amount) + '</span>';
      return li;
    }

    /* Initialbefüllung */
    for (var i = 0; i < 5; i++) feed.appendChild(makeItem());

    function tick() {
      if (document.hidden) return;
      var item = makeItem();
      feed.insertBefore(item, feed.firstChild);
      if (hasGsap && !prefersReduced) {
        gsap.from(item, { height: 0, opacity: 0, y: -12, duration: 0.5, ease: 'power3.out', clearProps: 'height' });
      }
      while (feed.children.length > 5) feed.removeChild(feed.lastChild);
      counter++;
      if (counterEl) counterEl.textContent = counter.toLocaleString('de-DE');
    }
    setInterval(tick, 2400);
  })();

  /* ---------- Reveal-Animationen ---------- */
  if (hasGsap && hasST && !prefersReduced) {

    /* Standard: data-reveal */
    document.querySelectorAll('[data-reveal]').forEach(function (el) {
      /* Hero-Elemente werden von der Intro-Timeline animiert */
      if (el.closest('.hero')) return;
      gsap.from(el, {
        y: 36, opacity: 0, duration: 0.9, ease: 'power3.out',
        scrollTrigger: { trigger: el, start: 'top 86%', once: true }
      });
    });

    /* Headlines: SplitText-Zeilenmaske — erst nach dem Font-Load splitten,
       sonst brechen die Zeilen nach dem Font-Swap falsch um */
    var initSplits = function () {
      document.querySelectorAll('[data-split]').forEach(function (el) {
        if (hasSplit) {
          try {
            var split = new SplitText(el, { type: 'lines', linesClass: 'split-line' });
            split.lines.forEach(function (line) {
              var wrap = document.createElement('div');
              wrap.style.overflow = 'hidden';
              wrap.style.paddingBlock = '0.04em';
              line.parentNode.insertBefore(wrap, line);
              wrap.appendChild(line);
            });
            gsap.from(split.lines, {
              yPercent: 115, duration: 1, stagger: 0.09, ease: 'power4.out',
              scrollTrigger: { trigger: el, start: 'top 85%', once: true }
            });
            return;
          } catch (err) { /* Fallback unten */ }
        }
        gsap.from(el, {
          y: 40, opacity: 0, duration: 1, ease: 'power3.out',
          scrollTrigger: { trigger: el, start: 'top 85%', once: true }
        });
      });
      ScrollTrigger.refresh();
    };
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(initSplits);
    } else {
      initSplits();
    }

    /* ---------- Problem-Sektion: horizontaler Scroll (Desktop) ---------- */
    var mm = gsap.matchMedia();
    mm.add('(min-width: 861px)', function () {
      var track = document.getElementById('problems-track');
      var pin = document.querySelector('.problems-pin');
      if (!track || !pin) return;

      var getDistance = function () {
        return Math.max(0, track.scrollWidth - window.innerWidth + 48);
      };

      gsap.to(track, {
        x: function () { return -getDistance(); },
        ease: 'none',
        scrollTrigger: {
          trigger: pin,
          start: 'top top',
          end: function () { return '+=' + getDistance(); },
          scrub: 1,
          pin: true,
          anticipatePin: 1,
          invalidateOnRefresh: true
        }
      });

      /* Karten leicht versetzt einblenden, während sie hereinscrollen */
      gsap.from('.problem-card', {
        opacity: 0.25, scale: 0.96, stagger: 0.05,
        scrollTrigger: { trigger: pin, start: 'top 70%', once: true }
      });
    });

    /* ---------- Lösung: Sticky-Karten skalieren beim Stapeln ---------- */
    var stepCards = gsap.utils.toArray('.step-card');
    stepCards.forEach(function (card, i) {
      var next = stepCards[i + 1];
      if (!next) return;
      gsap.to(card, {
        scale: 0.94, opacity: 0.55, transformOrigin: 'center top', ease: 'none',
        scrollTrigger: {
          trigger: next,
          start: 'top 80%',
          end: 'top 30%',
          scrub: true
        }
      });
    });

    /* ---------- Sparkline zeichnet sich beim Scrollen ---------- */
    var sparkLine = document.querySelector('.spark-line');
    if (sparkLine) {
      var len = sparkLine.getTotalLength();
      gsap.set(sparkLine, { strokeDasharray: len, strokeDashoffset: len });
      gsap.set('.spark-dot', { scale: 0, transformOrigin: 'center' });
      gsap.timeline({
        scrollTrigger: { trigger: '.bento-card--lg', start: 'top 75%', once: true }
      })
        .to(sparkLine, { strokeDashoffset: 0, duration: 1.6, ease: 'power2.inOut' })
        .to('.spark-dot', { scale: 1, duration: 0.4, ease: 'back.out(3)' }, '-=0.2');
    }

    /* ---------- Stats: Count-up ---------- */
    document.querySelectorAll('.count').forEach(function (el) {
      var target = parseInt(el.dataset.count, 10);
      var obj = { val: 0 };
      gsap.to(obj, {
        val: target, duration: 1.8, ease: 'power2.out',
        scrollTrigger: { trigger: el, start: 'top 85%', once: true },
        onUpdate: function () {
          el.textContent = Math.round(obj.val).toLocaleString('de-DE');
        }
      });
    });
  } else {
    /* Ohne GSAP/mit Reduced Motion: Zähler sofort final anzeigen */
    document.querySelectorAll('.count').forEach(function (el) {
      el.textContent = parseInt(el.dataset.count, 10).toLocaleString('de-DE');
    });
  }

  /* ---------- FAQ: animiertes Auf-/Zuklappen ---------- */
  document.querySelectorAll('.faq-item').forEach(function (item) {
    var summary = item.querySelector('summary');
    var body = item.querySelector('.faq-body');
    summary.addEventListener('click', function (e) {
      if (!hasGsap || prefersReduced) return; /* nativer Toggle */
      e.preventDefault();
      if (item.open) {
        gsap.to(body, {
          height: 0, opacity: 0, duration: 0.4, ease: 'power2.inOut',
          onComplete: function () { item.open = false; gsap.set(body, { clearProps: 'all' }); }
        });
      } else {
        item.open = true;
        gsap.from(body, {
          height: 0, opacity: 0, duration: 0.5, ease: 'power3.out',
          onComplete: function () { gsap.set(body, { clearProps: 'all' }); }
        });
      }
    });
  });

  /* ---------- Magnetische Buttons ---------- */
  if (!prefersReduced && hasGsap && window.matchMedia('(pointer: fine)').matches) {
    document.querySelectorAll('[data-magnetic]').forEach(function (btn) {
      btn.addEventListener('mousemove', function (e) {
        var r = btn.getBoundingClientRect();
        var x = e.clientX - r.left - r.width / 2;
        var y = e.clientY - r.top - r.height / 2;
        gsap.to(btn, { x: x * 0.22, y: y * 0.3, duration: 0.4, ease: 'power3.out' });
      });
      btn.addEventListener('mouseleave', function () {
        gsap.to(btn, { x: 0, y: 0, duration: 0.6, ease: 'elastic.out(1, 0.4)' });
      });
    });
  }

  /* ---------- Bento: Cursor-Glow ---------- */
  document.querySelectorAll('.bento-card').forEach(function (card) {
    card.addEventListener('mousemove', function (e) {
      var r = card.getBoundingClientRect();
      card.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      card.style.setProperty('--my', (e.clientY - r.top) + 'px');
    });
  });

})();
