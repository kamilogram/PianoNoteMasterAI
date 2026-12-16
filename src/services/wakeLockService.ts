// Dual-layer Wake Lock service:
// 1. Native Screen Wake Lock API (navigator.wakeLock.request('screen')) with automatic recovery
//    across permission prompts, sentinel releases, visibility changes, and a periodic watchdog.
// 2. Mounted muted inline <video> fallback:
//    - On Android / Chromium (including iframes blocking Permissions-Policy: screen-wake-lock),
//      uses a 100%-transparent alpha-channel VP8 WebM (alpha_mode=1) sized to >=36% viewport at
//      opacity:1 & pointer-events:none so Chromium's VideoWakeLock heuristics (viewport ratio,
//      visibility, unoccluded trackVisibility) keep the screen awake without obscuring the UI.
//    - On iOS Safari/PWA (or if WebM is unsupported), uses a 2x2px inline MP4 fallback.

// 64x64 1fps 10s yuva420p VP8 WebM (alpha_mode=1, 100% transparent pixels)
const TRANSPARENT_KEEP_AWAKE_WEBM =
  'data:video/webm;base64,GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQJChYECGFOAZwEAAAAAAAWnEU2bdLpNu4tTq4QVSalmU6yBoU27i1OrhBZUrmtTrIHYTbuMU6uEElTDZ1OsggEmTbuMU6uEHFO7a1OsggWR7AEAAAAAAABZAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAVSalmsirXsYMPQkBNgI1MYXZmNTguNzYuMTAwV0GNTGF2ZjU4Ljc2LjEwMESJiEDDiAAAAAAAFlSua8muAQAAAAAAAEDXgQFzxYj0TgVU9L3hGpyBACK1nIN1bmSGhVZfVlA4g4EBI+ODhDuaygDgAQAAAAAAAA2wgUC6gUCagQJTwIEBElTDZ0Cac3MBAAAAAAAAJ2PAgGfIAQAAAAAAABpFo4dFTkNPREVSRIeNTGF2ZjU4Ljc2LjEwMHNzAQAAAAAAAF9jwItjxYj0TgVU9L3hGmfIAQAAAAAAACJFo4dFTkNPREVSRIeVTGF2YzU4LjEzNC4xMDAgbGlidnB4Z8iiRaOIRFVSQVRJT05Eh5QwMDowMDoxMC4wMDAwMDAwMDAAAB9DtnVCR+eBAKABAAAAAAAAaqGqgQAAAPACAJ0BKkAAQAAAxwiFhYiZhIgEggAGcDxCYAqyIPcwAP7+7a4AdaEBAAAAAAAANKYBAAAAAAAAK+6BAaWm8AIAnQEqQABAAADHCIWFiJmEiASCAAZwPEJgCrIg9zAA/v88DACgAQAAAAAAAFShnYED6AAxAgADEBAAGAAZ1/QMAAEsBgCmAP7/q1CA+4L8GHWhAQAAAAAAACemAQAAAAAAAB7ugQGlmTECAAMQEAAYABnX9AwAASwGAKYA/v+6/0CgAQAAAAAAAFShnYEH0AAxAgADEBAAGAAZ1/QMAAEsBgCmAP7/q1CA+4L8GHWhAQAAAAAAACemAQAAAAAAAB7ugQGlmTECAAMQEAAYABnX9AwAASwGAKYA/v+6/0CgAQAAAAAAAFShnYELuAAxAgADEBAAGAAZ1/QMAAEsBgCmAP7/q1CA+4L8GHWhAQAAAAAAACemAQAAAAAAAB7ugQGlmTECAAMQEAAYABnX9AwAASwGAKYA/v+6/0CgAQAAAAAAAFShnYEPoAAxAgADEBAAGAAZ1/QMAAEsBgCmAP7/q1CA+4L8GHWhAQAAAAAAACemAQAAAAAAAB7ugQGlmTECAAMQEAAYABnX9AwAASwGAKYA/v+6/0CgAQAAAAAAAFShnYETiAAxAgADEBAAGAAZ1/QMAAEsBgCmAP7/q1CA+4L8GHWhAQAAAAAAACemAQAAAAAAAB7ugQGlmTECAAMQEAAYABnX9AwAASwGAKYA/v+6/0AfQ7Z1QXjnghdwoAEAAAAAAABUoZ2BAAAAMQIAAxAQABgAGdf0DAABLAYApgD+/6tQgPuC/Bh1oQEAAAAAAAAnpgEAAAAAAAAe7oEBpZkxAgADEBAAGAAZ1/QMAAEsBgCmAP7/uv9AoAEAAAAAAABUoZ2BA+gAMQIAAxAQABgAGdf0DAABLAYApgD+/6tQgPuC/Bh1oQEAAAAAAAAnpgEAAAAAAAAe7oEBpZkxAgADEBAAGAAZ1/QMAAEsBgCmAP7/uv9AoAEAAAAAAABUoZ2BB9AAMQIAAxAQABgAGdf0DAABLAYApgD+/6tQgPuC/Bh1oQEAAAAAAAAnpgEAAAAAAAAe7oEBpZkxAgADEBAAGAAZ1/QMAAEsBgCmAP7/uv9AoAEAAAAAAABUoZ2BC7gAMQIAAxAQABgAGdf0DAABLAYApgD+/6tQgPuC/Bh1oQEAAAAAAAAnpgEAAAAAAAAe7oEBpZkxAgADEBAAGAAZ1/QMAAEsBgCmAP7/uv9AHFO7a5G7j7OBALeK94EB8YIBxvCBAw==';

const KEEP_AWAKE_MP4 =
  'data:video/mp4;base64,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';

function isIOSLikeDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIOS = /iPad|iPhone|iPod/.test(ua);
  const isIPadOS = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  return isIOS || isIPadOS;
}

function isAndroidDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android/i.test(navigator.userAgent || '');
}

function isMobileDevice(): boolean {
  return isIOSLikeDevice() || isAndroidDevice();
}

function isPermissionsPolicyDisallowed(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const doc = document as unknown as {
      permissionsPolicy?: { allowsFeature?: (feature: string) => boolean };
      featurePolicy?: { allowsFeature?: (feature: string) => boolean };
    };
    if (doc.permissionsPolicy && typeof doc.permissionsPolicy.allowsFeature === 'function') {
      if (doc.permissionsPolicy.allowsFeature('screen-wake-lock') === false) return true;
    }
    if (doc.featurePolicy && typeof doc.featurePolicy.allowsFeature === 'function') {
      if (doc.featurePolicy.allowsFeature('screen-wake-lock') === false) return true;
    }
  } catch {
    // Ignore introspection errors
  }
  return false;
}

class WakeLockService {
  private isEnabled = false;
  private sentinel: WakeLockSentinel | null = null;
  private policyBlocked = false;
  private nativeRequestInFlight = false;
  private video: HTMLVideoElement | null = null;
  private usingTransparentWebm = false;
  private listenersAttached = false;
  private retryTimer: number | null = null;
  private watchdogInterval: number | null = null;

  private applyVideoLayout(video: HTMLVideoElement, useTransparentLarge: boolean): void {
    video.style.position = 'fixed';
    video.style.pointerEvents = 'none';

    if (useTransparentLarge) {
      // Chromium VideoWakeLock requires >=20% viewport area, >=75% intersection,
      // opacity === 1, and unoccluded visibility. Because the VP8 WebM is yuva420p
      // (alpha_mode=1, 100% transparent), it remains completely invisible to the user.
      video.style.left = '20vw';
      video.style.top = '20vh';
      video.style.right = 'auto';
      video.style.bottom = 'auto';
      video.style.width = '60vw';
      video.style.height = '60vh';
      video.style.opacity = '1';
      video.style.background = 'transparent';
      video.style.zIndex = '2147483000';
    } else {
      video.style.left = 'auto';
      video.style.top = 'auto';
      video.style.right = '0';
      video.style.bottom = '0';
      video.style.width = '2px';
      video.style.height = '2px';
      video.style.opacity = '0.01';
      video.style.background = 'transparent';
      video.style.zIndex = '1';
    }
  }

  private ensureVideoElement(): HTMLVideoElement | null {
    if (typeof document === 'undefined') return null;
    if (this.video) {
      if (!document.body.contains(this.video) && document.body) {
        document.body.appendChild(this.video);
      }
      return this.video;
    }

    const video = document.createElement('video');
    video.setAttribute('title', 'Keep screen awake');
    video.setAttribute('aria-hidden', 'true');
    video.setAttribute('playsinline', '');
    video.setAttribute('webkit-playsinline', '');
    video.setAttribute('muted', '');
    video.setAttribute('loop', '');
    video.setAttribute('disableRemotePlayback', '');
    video.setAttribute('x-webkit-airplay', 'deny');
    video.playsInline = true;
    video.muted = true;
    video.defaultMuted = true;
    video.volume = 0;
    video.loop = true;

    const canPlayVp8 =
      !isIOSLikeDevice() &&
      typeof video.canPlayType === 'function' &&
      video.canPlayType('video/webm; codecs="vp8"') !== '';

    this.usingTransparentWebm = canPlayVp8;
    this.applyVideoLayout(video, canPlayVp8);

    if (canPlayVp8) {
      video.src = TRANSPARENT_KEEP_AWAKE_WEBM;
      video.addEventListener(
        'error',
        () => {
          if (!this.usingTransparentWebm) return;
          // Graceful fallback to tiny MP4 if an exotic WebView fails to decode VP8 alpha
          this.usingTransparentWebm = false;
          this.applyVideoLayout(video, false);
          video.src = KEEP_AWAKE_MP4;
          if (this.isEnabled) {
            video.play().catch(() => {});
          }
        },
        { once: true }
      );
    } else {
      video.src = KEEP_AWAKE_MP4;
    }

    video.addEventListener('ended', () => {
      if (this.isEnabled) {
        try {
          video.currentTime = 0;
          video.play().catch(() => {});
        } catch {
          // Ignore seek errors
        }
      }
    });

    if (document.body) {
      document.body.appendChild(video);
    }
    this.video = video;
    return video;
  }

  private playFallbackVideo(): void {
    if (!this.isEnabled) return;
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
    const video = this.ensureVideoElement();
    if (!video) return;

    video.muted = true;
    video.volume = 0;
    if (!video.paused) return;

    try {
      const playPromise = video.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          // Will automatically retry on next user gesture or watchdog tick
        });
      }
    } catch {
      // Ignore autoplay restriction until user gesture
    }
  }

  private pauseFallbackVideo(): void {
    if (this.video && !this.video.paused) {
      try {
        this.video.pause();
      } catch {
        // Ignore pause errors
      }
    }
  }

  private clearRetryTimer(): void {
    if (this.retryTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
  }

  private scheduleNativeRetry(delayMs: number): void {
    if (!this.isEnabled || this.policyBlocked || typeof window === 'undefined') return;
    this.clearRetryTimer();
    this.retryTimer = window.setTimeout(() => {
      this.retryTimer = null;
      if (this.isEnabled && !this.policyBlocked) {
        this.requestNativeWakeLock();
      }
    }, delayMs);
  }

  private startWatchdog(): void {
    if (this.watchdogInterval !== null || typeof window === 'undefined') return;
    this.watchdogInterval = window.setInterval(() => {
      this.handleRecovery();
    }, 8000);
  }

  private stopWatchdog(): void {
    if (this.watchdogInterval !== null && typeof window !== 'undefined') {
      window.clearInterval(this.watchdogInterval);
      this.watchdogInterval = null;
    }
  }

  private requestNativeWakeLock(): void {
    if (!this.isEnabled || this.policyBlocked || this.nativeRequestInFlight) return;
    if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) {
      this.policyBlocked = true;
      return;
    }
    if (isPermissionsPolicyDisallowed()) {
      this.policyBlocked = true;
      return;
    }
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
    if (this.sentinel && !this.sentinel.released) return;

    this.nativeRequestInFlight = true;
    navigator.wakeLock
      .request('screen')
      .then((sentinel) => {
        this.nativeRequestInFlight = false;
        this.clearRetryTimer();
        if (!this.isEnabled) {
          sentinel.release().catch(() => {});
          return;
        }
        this.sentinel = sentinel;
        sentinel.addEventListener('release', () => {
          if (this.sentinel === sentinel) {
            this.sentinel = null;
          }
          if (this.isEnabled && typeof document !== 'undefined' && document.visibilityState === 'visible') {
            this.playFallbackVideo();
            this.scheduleNativeRetry(250);
          }
        });
        // Keep the video fallback active alongside native Wake Lock on mobile (Android & iOS)
        // because mobile OS power savers / permission dialogs / iframes frequently drop or ignore
        // native wake locks silently. Only pause fallback video on desktop browsers.
        if (!isMobileDevice()) {
          this.pauseFallbackVideo();
        }
      })
      .catch((err: unknown) => {
        this.nativeRequestInFlight = false;
        const errName = err instanceof Error ? err.name : '';
        const errMsg = err instanceof Error ? err.message : '';
        const blockedByPolicy =
          isPermissionsPolicyDisallowed() ||
          (errName === 'NotAllowedError' && /permissions?\s*policy|feature\s*policy|disallowed/i.test(errMsg));

        if (blockedByPolicy) {
          this.policyBlocked = true;
        } else {
          // Transient rejection (e.g. Android mic permission dialog took focus): retry shortly
          this.scheduleNativeRetry(600);
        }

        if (this.isEnabled) {
          this.playFallbackVideo();
        }
      });
  }

  private handleRecovery = (): void => {
    if (!this.isEnabled) return;
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;

    const hasActiveNative = Boolean(this.sentinel && !this.sentinel.released);
    const hasPlayingVideo = Boolean(this.video && !this.video.paused);

    if (!hasActiveNative && !this.policyBlocked) {
      this.requestNativeWakeLock();
    }
    if (this.policyBlocked || isMobileDevice() || !hasActiveNative) {
      if (!hasPlayingVideo) {
        this.playFallbackVideo();
      }
    }
  };

  private attachListeners(): void {
    if (this.listenersAttached || typeof window === 'undefined' || typeof document === 'undefined') return;
    this.listenersAttached = true;
    document.addEventListener('visibilitychange', this.handleRecovery);
    window.addEventListener('focus', this.handleRecovery);
    window.addEventListener('pageshow', this.handleRecovery);
    window.addEventListener('pointerdown', this.handleRecovery, { passive: true, capture: true });
    window.addEventListener('touchstart', this.handleRecovery, { passive: true, capture: true });
    window.addEventListener('touchend', this.handleRecovery, { passive: true, capture: true });
    window.addEventListener('click', this.handleRecovery, { passive: true, capture: true });
    window.addEventListener('keydown', this.handleRecovery, { passive: true, capture: true });
  }

  private detachListeners(): void {
    if (!this.listenersAttached || typeof window === 'undefined' || typeof document === 'undefined') return;
    this.listenersAttached = false;
    document.removeEventListener('visibilitychange', this.handleRecovery);
    window.removeEventListener('focus', this.handleRecovery);
    window.removeEventListener('pageshow', this.handleRecovery);
    window.removeEventListener('pointerdown', this.handleRecovery, true);
    window.removeEventListener('touchstart', this.handleRecovery, true);
    window.removeEventListener('touchend', this.handleRecovery, true);
    window.removeEventListener('click', this.handleRecovery, true);
    window.removeEventListener('keydown', this.handleRecovery, true);
  }

  /**
   * Enable wake lock. Call synchronously inside user click handlers when possible
   * so browsers (especially Android/iOS and iframes) preserve transient user activation.
   */
  public enable(): void {
    this.isEnabled = true;
    this.attachListeners();
    this.startWatchdog();

    // Start fallback video synchronously inside the user gesture so awaiting
    // native wakeLock (or getUserMedia) never loses user activation.
    this.playFallbackVideo();
    this.requestNativeWakeLock();
  }

  public disable(): void {
    this.isEnabled = false;
    this.clearRetryTimer();
    this.stopWatchdog();
    this.detachListeners();
    this.pauseFallbackVideo();

    if (this.sentinel) {
      const s = this.sentinel;
      this.sentinel = null;
      try {
        if (!s.released) {
          s.release().catch(() => {});
        }
      } catch {
        // Ignore release errors
      }
    }
  }
}

export const wakeLockService = new WakeLockService();
