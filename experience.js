(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const today = new Date();
  const localDate = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const date = $('#orderDate');
  if (date) date.min = localDate;

  document.querySelectorAll('.faq-item').forEach(item => {
    item.addEventListener('toggle', () => {
      if (!item.open) return;
      document.querySelectorAll('.faq-item').forEach(other => {
        if (other !== item) other.open = false;
      });
    });
  });

  const nav = $('#mainNav');
  const menu = $('#mobileMenu');
  if (nav) nav.setAttribute('aria-label', 'Main navigation');
  if (menu && nav) {
    menu.setAttribute('aria-controls', 'mainNav');
    if (!menu.hasAttribute('aria-expanded')) menu.setAttribute('aria-expanded', 'false');
  }
})();

// Viewport-aware video orchestration. Videos are muted, lazy-started and paused
// outside the viewport to respect mobile bandwidth and battery.
(() => {
  const clips = [...document.querySelectorAll(
    '.scene-video, .atelier-film-video, .gift-video, .crafting-video, .motion-interlude-video, .occasion-video'
  )];
  if (!clips.length) return;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const saveData = Boolean(navigator.connection && navigator.connection.saveData);
  const states = new Map();
  let activeMobileVideo = null;
  const isSmallScreen = () => window.matchMedia('(max-width: 820px)').matches;

  function frameFor(video) {
    return video.closest(
      '.hero-scene-media, .atelier-film-frame, .corporate-video-frame, .crafting-image, .motion-interlude-frame, .occasion-visual'
    );
  }

  function setFailed(video) {
    const frame = frameFor(video);
    video.pause();
    video.classList.add('video-failed');
    video.classList.remove('video-playing', 'play-blocked');
    if (frame) frame.classList.add('video-failed');
    if (frame) frame.classList.remove('video-playing');
  }

  clips.forEach(video => {
    const frame = frameFor(video);
    states.set(video, { requested: false, failed: false, visible: false, playToken: 0 });
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    video.setAttribute('muted', '');
    video.setAttribute('playsinline', '');
    video.preload = 'none';

    video.addEventListener('playing', () => {
      const state = states.get(video);
      const allowedToShow = state && state.visible && !document.hidden && (!isSmallScreen() || activeMobileVideo === video);
      if (!allowedToShow) {
        video.pause();
        video.classList.remove('video-playing');
        if (frame) frame.classList.remove('video-playing');
        return;
      }
      if (state) state.failed = false;
      video.classList.add('video-playing', 'video-loaded');
      video.classList.remove('video-failed', 'play-blocked');
      if (frame) {
        frame.classList.add('video-playing');
        frame.classList.remove('video-failed');
      }
    });
    video.addEventListener('error', () => {
      const state = states.get(video);
      if (state) state.failed = true;
      setFailed(video);
    });
    video.addEventListener('stalled', () => {
      // A network stall is not a permanent failure. Keep the poster until playback resumes.
      if (!video.classList.contains('video-playing')) video.classList.add('play-blocked');
    });
  });

  function pauseOthers(current) {
    if (!isSmallScreen()) return;
    activeMobileVideo = current;
    clips.forEach(other => {
      if (other !== current) {
        const otherState = states.get(other);
        if (otherState) otherState.playToken += 1;
        if (!other.paused) other.pause();
        other.classList.remove('video-playing');
        const otherFrame = frameFor(other);
        if (otherFrame) otherFrame.classList.remove('video-playing');
      }
    });
  }

  function start(video) {
    const state = states.get(video);
    if (!state || state.failed || document.hidden) return;
    pauseOthers(video);
    const playToken = ++state.playToken;
    if (!state.requested) {
      state.requested = true;
      try { video.load(); } catch (_) { /* Keep its poster. */ }
    }
    const attempt = video.play();
    if (attempt && typeof attempt.then === 'function') {
      attempt.then(() => {
        // A play promise can resolve after a scroll or a newer mobile clip request.
        const stillCurrent = state.playToken === playToken && state.visible && !document.hidden;
        const mobileOwner = !isSmallScreen() || activeMobileVideo === video;
        if (!stillCurrent || !mobileOwner) {
          video.pause();
          video.classList.remove('video-playing');
          const frame = frameFor(video);
          if (frame) frame.classList.remove('video-playing');
        }
      }).catch(() => {
        // Safari/iOS may defer autoplay. The poster remains visible and no ghost layer is shown.
        video.classList.add('play-blocked');
      });
    }
  }

  if (reduceMotion || saveData) {
    clips.forEach(video => {
      const frame = frameFor(video);
      video.pause();
      video.classList.add('motion-disabled');
      if (frame) frame.classList.add('motion-disabled');
    });
    return;
  }

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        const video = entry.target;
        const state = states.get(video);
        if (!state || state.failed) return;
        state.visible = entry.isIntersecting;
        if (entry.isIntersecting) start(video);
        else {
          state.playToken += 1;
          video.pause();
          video.classList.remove('video-playing');
          const frame = frameFor(video);
          if (frame) frame.classList.remove('video-playing');
          if (activeMobileVideo === video) activeMobileVideo = null;
        }
      });
    }, { threshold: 0.18, rootMargin: '90px 0px' });
    clips.forEach(video => observer.observe(video));
  } else {
    clips.slice(0, 1).forEach(video => {
      const state = states.get(video);
      if (state) state.visible = true;
      start(video);
    });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      activeMobileVideo = null;
      clips.forEach(video => {
        const state = states.get(video);
        if (state) state.playToken += 1;
        video.pause();
        video.classList.remove('video-playing');
        const frame = frameFor(video);
        if (frame) frame.classList.remove('video-playing');
      });
    }
    else clips.forEach(video => {
      const state = states.get(video);
      if (state && state.visible && !state.failed) start(video);
    });
  });
})();
