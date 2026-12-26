/* TypeMetrics — Vintage Typewriter Desk animation personality.
   Carriage-return motion: things slide in from the right in mechanical
   steps, the headline strikes in letter by letter like typewriter keys,
   and the stat keycaps press down as they land.
   Safety contract:
   - No GSAP (CDN fail / offline)  -> does nothing, site works as before.
   - prefers-reduced-motion        -> does nothing.
   - Never hides content via CSS; initial states are set by GSAP only,
     and every tween clearProps on finish.
   - Transform/opacity only. No scroll-jacking, no pinning, no blur.
   - Never animates the typing sheet's contents, keyboard keys, inputs,
     or the result panel (the app's own state changes own those).
   - Idempotent: a second run is a no-op. */
(function () {
  "use strict";
  if (typeof window === "undefined") return;
  if (window.__gsapEnhanceDone) return;
  window.__gsapEnhanceDone = true;

  var gsap = window.gsap;
  if (!gsap) return; // CDN failed: leave the page exactly as it was.
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  var hasST = typeof window.ScrollTrigger !== "undefined";
  if (hasST) gsap.registerPlugin(window.ScrollTrigger);

  /* Mechanical stepped easing — a carriage does not glide, it clicks. */
  function stepped(n) {
    return function (p) {
      if (p >= 1) return 1;
      return Math.floor(p * n) / n;
    };
  }
  function visible(el) {
    var r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }

  function run() {
    /* 1. Top bar drops in like the carriage rail locking. */
    var header = document.querySelector(".topbar");
    if (header && visible(header)) {
      gsap.from(header, {
        y: -22, autoAlpha: 0, duration: 0.42, ease: stepped(6),
        clearProps: "transform,opacity,visibility"
      });
    }

    /* 2. Headline strikes in letter by letter. Text is preserved:
       chars are wrapped in aria-hidden spans, h1 keeps an aria-label. */
    var h1 = document.querySelector(".hero h1");
    if (h1 && visible(h1)) {
      var label = h1.textContent.replace(/\s+/g, " ").trim();
      var chars = [];
      (function wrap(node) {
        var kids = Array.prototype.slice.call(node.childNodes);
        kids.forEach(function (kid) {
          if (kid.nodeType === 3) {
            var frag = document.createDocumentFragment();
            kid.textContent.split("").forEach(function (ch) {
              if (ch === " ") { frag.appendChild(document.createTextNode(" ")); return; }
              var s = document.createElement("span");
              s.className = "type-ch";
              s.setAttribute("aria-hidden", "true");
              s.textContent = ch;
              frag.appendChild(s);
              chars.push(s);
            });
            node.replaceChild(frag, kid);
          } else if (kid.nodeType === 1 && kid.tagName !== "BR") {
            wrap(kid);
          }
        });
      })(h1);
      if (chars.length) {
        h1.setAttribute("aria-label", label);
        gsap.from(chars, {
          autoAlpha: 0, y: 5, duration: 0.05, stagger: 0.045,
          ease: "none", delay: 0.15,
          clearProps: "transform,opacity,visibility"
        });
      }
    }

    /* 3. Eyebrow + sub return with the carriage: from the right, stepped. */
    var heroBits = document.querySelectorAll(".hero .eyebrow, .hero .sub");
    var bits = [];
    heroBits.forEach(function (el) { if (visible(el)) bits.push(el); });
    if (bits.length) {
      gsap.from(bits, {
        x: 64, autoAlpha: 0, duration: 0.5, stagger: 0.12,
        ease: stepped(7), delay: 0.1,
        clearProps: "transform,opacity,visibility"
      });
    }

    /* 4. Stat keycaps press down as they land, left to right. */
    var caps = document.querySelectorAll(".stats .stat");
    var capList = [];
    caps.forEach(function (el) { if (visible(el)) capList.push(el); });
    if (capList.length) {
      gsap.from(capList, {
        y: -14, scaleY: 0.8, autoAlpha: 0, transformOrigin: "50% 100%",
        duration: 0.34, stagger: 0.09, ease: stepped(4), delay: 0.45,
        clearProps: "transform,opacity,visibility"
      });
    }

    /* Paper slips keep their resting tilt through the tween. */
    function slipTilt(i, el) {
      if (!el.closest || !el.closest(".tip-grid")) return 0;
      var sibs = el.parentElement.children;
      return (Array.prototype.indexOf.call(sibs, el) % 2 === 0) ? -0.6 : 0.5;
    }

    /* 5. Below-fold paper slips carriage-return in on scroll, once. */
    if (hasST) {
      var slips = [];
      document.querySelectorAll(".history h2, .tips h2, .tip-grid article, .formula")
        .forEach(function (el) { if (visible(el)) slips.push(el); });
      if (slips.length) {
        gsap.set(slips, { x: 56, autoAlpha: 0, rotation: slipTilt });
        window.ScrollTrigger.batch(slips, {
          start: "top 92%",
          once: true,
          onEnter: function (batch) {
            gsap.to(batch, {
              x: 0, autoAlpha: 1, rotation: slipTilt, duration: 0.5, stagger: 0.09,
              ease: stepped(7), overwrite: true,
              clearProps: "transform,opacity,visibility"
            });
          }
        });
        /* Safety net: nothing may stay invisible. */
        setTimeout(function () {
          slips.forEach(function (el) {
            if (gsap.getProperty(el, "opacity") === 0) {
              gsap.set(el, { clearProps: "transform,opacity,visibility" });
            }
          });
        }, 4000);
      }
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", run);
  } else {
    run();
  }
})();
