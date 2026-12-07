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

  // The floating order action stays available elsewhere, but never covers product cards.
  const floatingOrder = $('#floatingOrder');
  const shop = $('#shop');
  if (floatingOrder && shop && 'IntersectionObserver' in window) {
    const catalogObserver = new IntersectionObserver(([entry]) => {
      const inCatalog = Boolean(entry && entry.isIntersecting);
      floatingOrder.classList.toggle('is-hidden-over-catalog', inCatalog);
      floatingOrder.setAttribute('aria-hidden', String(inCatalog));
      floatingOrder.tabIndex = inCatalog ? -1 : 0;
    }, { threshold: 0, rootMargin: '0px' });
    catalogObserver.observe(shop);
  }
})();

// Viewport-aware video orchestration. One active clip on phones prevents nearby
// IntersectionObserver targets from repeatedly pausing each other during scroll.
(() => {
  const clips = [...document.querySelectorAll(
    '.scene-video, .atelier-film-video, .gift-video, .crafting-video, .motion-interlude-video, .occasion-video'
  )];
  if (!clips.length) return;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const saveData = Boolean(navigator.connection && navigator.connection.saveData);
  const mobileQuery = window.matchMedia('(max-width: 820px)');
  const isSmallScreen = () => mobileQuery.matches;
  const states = new Map();
  let activeMobileVideo = null;
  const ENTER_RATIO = 0.24;
  const KEEP_RATIO = 0.18;

  function frameFor(video) {
    return video.closest(
      '.hero-scene-media, .atelier-film-frame, .corporate-video-frame, .crafting-image, .motion-interlude-frame, .occasion-visual'
    );
  }

  function clearTimers(state, video) {
    if (state.startupTimer) clearTimeout(state.startupTimer);
    if (state.stallTimer) clearInterval(state.stallTimer);
    if (state.frameStallTimer) clearInterval(state.frameStallTimer);
    if (video && state.frameWatchId != null && typeof video.cancelVideoFrameCallback === 'function') {
      try { video.cancelVideoFrameCallback(state.frameWatchId); } catch (_) { /* Ignore an expired frame callback. */ }
    }
    state.startupTimer = null;
    state.stallTimer = null;
    state.frameStallTimer = null;
    state.frameWatchId = null;
  }

  function resetVisibleState(video) {
    const frame = frameFor(video);
    video.classList.remove('video-playing', 'play-blocked');
    if (frame) frame.classList.remove('video-playing');
  }

  function pauseClip(video) {
    const state = states.get(video);
    if (state) {
      state.playToken += 1;
      state.starting = false;
      clearTimers(state, video);
    }
    if (!video.paused) video.pause();
    resetVisibleState(video);
  }

  function failClip(video, reason) {
    const state = states.get(video);
    if (!state || state.failed) return;
    state.failed = true;
    state.starting = false;
    state.playToken += 1;
    clearTimers(state, video);
    if (!video.paused) video.pause();
    const frame = frameFor(video);
    video.classList.add('video-failed');
    video.classList.remove('video-playing', 'play-blocked');
    if (frame) {
      frame.classList.add('video-failed');
      frame.classList.remove('video-playing');
    }
    if (activeMobileVideo === video) activeMobileVideo = null;
    console.warn('TNAMECH video fallback:', reason || 'media unavailable', video.currentSrc || video.src || '(no source)');
  }

  function startWatchdog(video) {
    const state = states.get(video);
    if (!state) return;
    clearTimers(state, video);
    state.lastTime = Number.isFinite(video.currentTime) ? video.currentTime : 0;
    state.lastProgressAt = Date.now();
    state.startupTimer = setTimeout(() => {
      if (state.ratio >= KEEP_RATIO && !video.classList.contains('video-playing')) {
        failClip(video, 'playback did not start in time');
      }
    }, 18000);
    state.stallTimer = setInterval(() => {
      if (!state.visible || video.paused || video.readyState < 2) return;
      const nowTime = Number.isFinite(video.currentTime) ? video.currentTime : 0;
      const progressed = nowTime > state.lastTime + 0.08 || nowTime < state.lastTime - 0.5;
      if (progressed) {
        state.lastTime = nowTime;
        state.lastProgressAt = Date.now();
      } else if (Date.now() - state.lastProgressAt > 8500) {
        failClip(video, 'playback stalled');
      }
    }, 2200);

    // Where supported, monitor decoded frames as well as currentTime. This catches
    // mobile browsers that advance the media clock while the displayed frame freezes.
    if (typeof video.requestVideoFrameCallback === 'function') {
      state.lastFrameAt = Date.now();
      const onFrame = () => {
        if (!state.visible || video.paused || state.failed) return;
        state.lastFrameAt = Date.now();
        state.frameWatchId = video.requestVideoFrameCallback(onFrame);
      };
      state.frameWatchId = video.requestVideoFrameCallback(onFrame);
      state.frameStallTimer = setInterval(() => {
        if (state.visible && !video.paused && Date.now() - state.lastFrameAt > 8500) {
          failClip(video, 'video frames stopped rendering');
        }
      }, 2200);
    }
  }

  clips.forEach(video => {
    const frame = frameFor(video);
    states.set(video, {
      ratio: 0,
      visible: false,
      requested: false,
      starting: false,
      failed: false,
      playToken: 0,
      lastTime: 0,
      lastProgressAt: 0,
      startupTimer: null,
      stallTimer: null,
      frameWatchId: null,
      frameStallTimer: null,
      lastFrameAt: 0
    });
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    video.setAttribute('muted', '');
    video.setAttribute('playsinline', '');
    video.preload = 'none';

    video.addEventListener('playing', () => {
      const state = states.get(video);
      if (!state) return;
      const mobileOwner = !isSmallScreen() || activeMobileVideo === video;
      const allowedToShow = state.ratio >= KEEP_RATIO && !document.hidden && mobileOwner && !state.failed;
      if (!allowedToShow) {
        pauseClip(video);
        return;
      }
      state.starting = false;
      video.classList.add('video-playing', 'video-loaded');
      video.classList.remove('video-failed', 'play-blocked');
      if (frame) {
        frame.classList.add('video-playing');
        frame.classList.remove('video-failed');
      }
      startWatchdog(video);
    });

    video.addEventListener('timeupdate', () => {
      const state = states.get(video);
      if (!state || !video.classList.contains('video-playing')) return;
      const nowTime = Number.isFinite(video.currentTime) ? video.currentTime : 0;
      if (nowTime > state.lastTime + 0.04 || nowTime < state.lastTime - 0.5) {
        state.lastTime = nowTime;
        state.lastProgressAt = Date.now();
      }
    });

    video.addEventListener('waiting', () => {
      const state = states.get(video);
      if (!state || !state.visible || !video.classList.contains('video-playing')) return;
      if (state.stallTimer) clearInterval(state.stallTimer);
      state.stallTimer = setInterval(() => {
        if (video.readyState >= 3 && !video.paused) {
          startWatchdog(video);
          return;
        }
        if (Date.now() - state.lastProgressAt > 8500) failClip(video, 'video buffering timeout');
      }, 1200);
    });

    video.addEventListener('error', () => failClip(video, 'media error'));
    video.addEventListener('abort', () => {
      const state = states.get(video);
      if (state && state.visible && !document.hidden && !state.failed) {
        // Abort is commonly emitted when mobile Safari pauses an off-screen video.
        if (state.ratio < KEEP_RATIO) pauseClip(video);
      }
    });
  });

  if (reduceMotion || saveData) {
    clips.forEach(video => {
      const frame = frameFor(video);
      video.pause();
      video.classList.add('motion-disabled');
      if (frame) frame.classList.add('motion-disabled');
    });
    return;
  }

  function startClip(video) {
    const state = states.get(video);
    if (!state || state.failed || document.hidden || state.ratio < KEEP_RATIO) return;
    if (isSmallScreen() && activeMobileVideo !== video) return;
    if (state.starting || (!video.paused && video.classList.contains('video-playing'))) return;

    state.starting = true;
    const token = ++state.playToken;
    if (!state.requested) {
      state.requested = true;
      try { video.load(); } catch (_) { /* The still poster remains available. */ }
    }
    state.startupTimer = setTimeout(() => {
      if (state.playToken === token && !video.classList.contains('video-playing')) {
        failClip(video, 'playback start timeout');
      }
    }, 18000);

    let playResult;
    try { playResult = video.play(); }
    catch (error) {
      state.starting = false;
      video.classList.add('play-blocked');
      return;
    }
    if (playResult && typeof playResult.then === 'function') {
      playResult.then(() => {
        const mobileOwner = !isSmallScreen() || activeMobileVideo === video;
        const stillCurrent = state.playToken === token && state.ratio >= KEEP_RATIO && !document.hidden && mobileOwner;
        if (!stillCurrent) pauseClip(video);
      }).catch(error => {
        if (state.playToken !== token) return;
        state.starting = false;
        if (state.startupTimer) clearTimeout(state.startupTimer);
        state.startupTimer = null;
        video.classList.add('play-blocked');
        // Autoplay can be blocked by a browser policy; preserve the poster and retry on a later visibility change.
        if (error && error.name !== 'NotAllowedError' && error.name !== 'AbortError') {
          console.warn('TNAMECH video play rejected:', error);
        }
      });
    }
  }

  function updatePlayback() {
    if (document.hidden) return;
    if (isSmallScreen()) {
      const eligible = clips
        .map(video => ({ video, state: states.get(video) }))
        .filter(item => item.state && !item.state.failed && item.state.ratio >= ENTER_RATIO)
        .sort((a, b) => b.state.ratio - a.state.ratio);
      let next = eligible.length ? eligible[0].video : null;

      // Avoid swapping clips on tiny ratio changes while the current clip is still clearly visible.
      if (activeMobileVideo) {
        const currentState = states.get(activeMobileVideo);
        const bestState = next && states.get(next);
        if (currentState && !currentState.failed && currentState.ratio >= KEEP_RATIO &&
            (!bestState || bestState.ratio < currentState.ratio + 0.14)) {
          next = activeMobileVideo;
        }
      }

      if (next !== activeMobileVideo) {
        if (activeMobileVideo) pauseClip(activeMobileVideo);
        activeMobileVideo = next;
      }
      clips.forEach(video => {
        const state = states.get(video);
        state.visible = state.ratio >= KEEP_RATIO;
        if (video !== activeMobileVideo) pauseClip(video);
      });
      if (activeMobileVideo) startClip(activeMobileVideo);
      return;
    }

    activeMobileVideo = null;
    clips.forEach(video => {
      const state = states.get(video);
      state.visible = state.ratio >= KEEP_RATIO;
      if (state.visible && !state.failed) startClip(video);
      else pauseClip(video);
    });
  }

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        const state = states.get(entry.target);
        if (!state) return;
        state.ratio = entry.isIntersecting ? entry.intersectionRatio : 0;
        state.visible = state.ratio >= KEEP_RATIO;
      });
      updatePlayback();
    }, {
      threshold: [0, 0.12, 0.18, 0.24, 0.36, 0.5, 0.65, 0.8, 1],
      rootMargin: '0px'
    });
    clips.forEach(video => observer.observe(video));
  } else {
    const first = clips[0];
    const state = states.get(first);
    if (state) state.ratio = 1;
    activeMobileVideo = first;
    updatePlayback();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      activeMobileVideo = null;
      clips.forEach(pauseClip);
    } else updatePlayback();
  });
  window.addEventListener('resize', updatePlayback, { passive: true });
})();
