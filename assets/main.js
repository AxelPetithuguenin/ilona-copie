/* ═══════════════════════════════════════════════════════════════════
   ILONA PETITHUGUENIN — comportements de la page
   JavaScript natif, sans dépendance. Dégradation propre si désactivé.
   ═══════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var doux = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $  = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  /* ─────────────────────────────────────────────────────────
     1. Menu en tiroir
     ───────────────────────────────────────────────────────── */
  var ent    = $('#head');
  var nav    = $('#nav');
  var burger = $('#burger');
  var voile  = null;

  if (nav && burger) {
    voile = document.createElement('div');
    voile.className = 'voile';
    voile.setAttribute('aria-hidden', 'true');
    document.body.appendChild(voile);

    var ouvrirNav = function (ouvert) {
      nav.classList.toggle('est-ouvert', ouvert);
      voile.classList.toggle('est-ouvert', ouvert);
      burger.setAttribute('aria-expanded', ouvert ? 'true' : 'false');
      burger.setAttribute('aria-label', ouvert ? 'Fermer le menu' : 'Ouvrir le menu');
      document.body.style.overflow = ouvert ? 'hidden' : '';
    };
    var fermerNav = function () { ouvrirNav(false); };

    burger.addEventListener('click', function () {
      ouvrirNav(burger.getAttribute('aria-expanded') !== 'true');
    });
    voile.addEventListener('click', fermerNav);
    $$('a', nav).forEach(function (a) { a.addEventListener('click', fermerNav); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && burger.getAttribute('aria-expanded') === 'true') {
        fermerNav();
        burger.focus();
      }
    });
    // Le tiroir n'existe qu'en dessous de 960 px : on referme au retour desktop.
    var large = window.matchMedia('(min-width: 961px)');
    var auLarge = function (e) { if (e.matches) fermerNav(); };
    if (large.addEventListener) large.addEventListener('change', auLarge);
    else if (large.addListener) large.addListener(auLarge);
  }

  /* ─────────────────────────────────────────────────────────
     2. Révélations au défilement, décalées entre voisins
     ───────────────────────────────────────────────────────── */
  var aReveler = $$('.reveal');

  if (!doux || !('IntersectionObserver' in window)) {
    aReveler.forEach(function (el) { el.classList.add('est-vu'); });
  } else {
    var oeil = new IntersectionObserver(function (entrees) {
      entrees.forEach(function (e) {
        if (!e.isIntersecting) return;
        var el = e.target;
        var freres = el.parentElement ? $$('.reveal', el.parentElement) : [];
        var rang = freres.indexOf(el);
        el.style.transitionDelay = (rang > 0 ? Math.min(rang, 5) * 90 : 0) + 'ms';
        el.classList.add('est-vu');
        oeil.unobserve(el);
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.08 });

    aReveler.forEach(function (el) { oeil.observe(el); });

    // Ce qui est déjà dans la première fenêtre au chargement doit apparaître
    // tout de suite : l'observateur, lui, attend un défilement.
    window.requestAnimationFrame(function () {
      var rang = 0;
      aReveler.forEach(function (el) {
        if (el.classList.contains('est-vu')) return;
        if (el.getBoundingClientRect().top >= window.innerHeight) return;
        el.style.transitionDelay = Math.min(rang++, 7) * 85 + 'ms';
        el.classList.add('est-vu');
        oeil.unobserve(el);
      });
    });
  }

  /* ─────────────────────────────────────────────────────────
     3. Emplacements photo : si le fichier manque, on affiche
        un cadre propre au lieu d'une image cassée.
     ───────────────────────────────────────────────────────── */
  $$('img[data-emplacement]').forEach(function (img) {
    var marquerVide = function () {
      img.classList.add('est-vide');
      var dep = img.parentElement && $('.depot', img.parentElement);
      if (dep) dep.classList.add('est-visible');
    };
    if (img.complete) {
      if (!img.naturalWidth) marquerVide();
    } else {
      img.addEventListener('error', marquerVide);
    }
  });

  /* ─────────────────────────────────────────────────────────
     4. Accordéons FAQ — repli JS si le navigateur n'anime pas
        encore ::details-content.
     ───────────────────────────────────────────────────────── */
  var animeNatif = window.CSS && CSS.supports &&
                   CSS.supports('interpolate-size', 'allow-keywords');

  if (doux && !animeNatif) {
    $$('.faq__i').forEach(function (det) {
      var resume = $('.faq__q', det);
      var corps  = $('.faq__r', det);
      if (!resume || !corps) return;

      corps.style.overflow = 'hidden';
      corps.style.transition = 'height .45s cubic-bezier(.22,.61,.36,1)';
      if (!det.open) corps.style.height = '0px';

      resume.addEventListener('click', function (e) {
        e.preventDefault();
        var h = corps.scrollHeight;
        if (det.open) {
          corps.style.height = h + 'px';
          requestAnimationFrame(function () { corps.style.height = '0px'; });
          window.setTimeout(function () { det.open = false; }, 450);
        } else {
          det.open = true;
          corps.style.height = '0px';
          requestAnimationFrame(function () { corps.style.height = corps.scrollHeight + 'px'; });
          window.setTimeout(function () { corps.style.height = 'auto'; }, 460);
        }
      });
    });
  }

  /* ─────────────────────────────────────────────────────────
     5. Un seul écouteur de défilement : en-tête collé,
        jauge de lecture, lien actif, parallaxe du portrait.
     ───────────────────────────────────────────────────────── */
  var jauge   = $('#jauge');
  var heroImg = $('#heroImg');
  var liens   = $$('.nav a[href^="#"]').filter(function (a) {
    return a.getAttribute('href').length > 1 && $(a.getAttribute('href'));
  });
  var cibles  = liens.map(function (a) { return $(a.getAttribute('href')); });

  function majColle() {
    if (ent) ent.classList.toggle('est-colle', window.scrollY > 40);
  }

  function majJauge() {
    if (!jauge) return;
    var h = document.documentElement.scrollHeight - window.innerHeight;
    var p = h > 0 ? Math.min(1, Math.max(0, window.scrollY / h)) : 0;
    jauge.style.transform = 'scaleX(' + p.toFixed(4) + ')';
  }

  function majActif() {
    if (!cibles.length) return;
    var repere = window.scrollY + window.innerHeight * 0.3;
    var actif = -1;
    for (var i = 0; i < cibles.length; i++) {
      if (cibles[i].offsetTop <= repere) actif = i;
    }
    // En bas de page, le dernier lien reste actif.
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) {
      actif = cibles.length - 1;
    }
    liens.forEach(function (a, i) { a.classList.toggle('est-actif', i === actif); });
  }

  function majParallaxe() {
    if (!heroImg || !doux) return;
    var y = window.scrollY;
    if (y > window.innerHeight * 1.2) return;
    // Plafonné : au-delà, l'image sortirait de la marge de 60 px que lui
    // laisse sa figure et réapparaîtrait sous le dégradé.
    var d = Math.min(y * 0.055, 55);
    heroImg.style.transform = 'translate3d(0,' + d.toFixed(2) + 'px,0)';
  }

  var enAttente = false;
  function auDefilement() {
    if (enAttente) return;
    enAttente = true;
    window.requestAnimationFrame(function () {
      majColle();
      majJauge();
      majActif();
      majParallaxe();
      enAttente = false;
    });
  }

  window.addEventListener('scroll', auDefilement, { passive: true });
  window.addEventListener('resize', auDefilement);
  auDefilement();

  /* ─────────────────────────────────────────────────────────
     6. Formulaire de contact — envoi sans quitter la page.
        Sans JavaScript, contact.php redirige avec ?envoi=ok|erreur.
     ───────────────────────────────────────────────────────── */
  var form = $('#form');
  var conf = $('#formConf');
  var envoi = $('#formEnvoi');

  if (form && conf && envoi && window.fetch) {
    var libelle = envoi.textContent;

    var afficher = function (texte, etat) {
      conf.textContent = texte;
      conf.setAttribute('data-etat', etat);
      conf.hidden = false;
    };

    form.addEventListener('submit', function (e) {
      // On laisse le navigateur signaler les champs manquants.
      if (!form.checkValidity()) {
        form.reportValidity();
        e.preventDefault();
        return;
      }
      e.preventDefault();

      envoi.disabled = true;
      envoi.textContent = 'Envoi en cours…';
      conf.hidden = true;

      fetch(form.action, {
        method: 'POST',
        body: new FormData(form),
        headers: { 'X-Requested-With': 'fetch', 'Accept': 'application/json' }
      })
        .then(function (r) {
          return r.text().then(function (t) {
            var d = null;
            try { d = JSON.parse(t); } catch (err) { /* réponse non JSON */ }
            return { statut: r.status, donnees: d };
          });
        })
        .then(function (r) {
          // contact.php répond { ok: bool, message: string }.
          if (!r.donnees || typeof r.donnees.ok !== 'boolean') {
            throw new Error('Réponse inattendue du serveur');
          }
          if (!r.donnees.ok) {
            afficher(r.donnees.message || 'Votre message n’a pas pu être envoyé.', 'erreur');
            return;
          }
          form.reset();
          afficher(
            r.donnees.message ||
            'Merci, votre message est parti. Je vous réponds sous 48 heures ouvrées.',
            'ok'
          );
        })
        .catch(function () {
          afficher(
            'L’envoi n’a pas abouti. Vous pouvez m’écrire directement à ' +
            'avocat@ilonapetithuguenin.fr ou appeler le 06 12 79 68 88.',
            'erreur'
          );
        })
        .then(function () {
          envoi.disabled = false;
          envoi.textContent = libelle;
        });
    });
  }

  /* Repli sans JavaScript : message après redirection de contact.php */
  if (conf) {
    var q = new URLSearchParams(window.location.search).get('envoi');
    if (q === 'ok') {
      conf.textContent = 'Merci, votre message est parti. Je vous réponds sous 48 heures ouvrées.';
      conf.setAttribute('data-etat', 'ok');
      conf.hidden = false;
    } else if (q === 'erreur') {
      conf.textContent = 'L’envoi n’a pas abouti. Vous pouvez m’écrire directement à ' +
                         'avocat@ilonapetithuguenin.fr ou appeler le 06 12 79 68 88.';
      conf.setAttribute('data-etat', 'erreur');
      conf.hidden = false;
    }
  }

  /* ─────────────────────────────────────────────────────────
     7. Année du copyright
     ───────────────────────────────────────────────────────── */
  var an = $('#year');
  if (an) an.textContent = String(new Date().getFullYear());

})();
