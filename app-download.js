/**
 * SenaiVest — Notificação e Central de Download do Aplicativo Android
 *
 * Para apontar para a Google Play Store após a publicação, basta preencher
 * `playStoreUrl` abaixo com o link oficial do app na loja.
 */
(function () {
  'use strict';

  var APP_CONFIG = {
    version: '6.3.0',
    apkSizeLabel: '~9,3 MB',
    apkUrl: 'downloads/SenaiVest.apk',
    apkFileName: 'SenaiVest-v6.3.0.apk',
    // Quando publicar na Google Play Store, preencha abaixo:
    // ex.: 'https://play.google.com/store/apps/details?id=br.com.senaivest.app'
    playStoreUrl: ''
  };

  window.SENAIVEST_APP_CONFIG = APP_CONFIG;

  var DISMISS_STORAGE_KEY = 'senaivest_app_notif_dismissed_until';
  var DISMISS_DAYS = 7;

  function isRunningInsideNativeApp() {
    return !!(
      window.Capacitor &&
      typeof window.Capacitor.isNativePlatform === 'function' &&
      window.Capacitor.isNativePlatform()
    );
  }

  function isAndroidDevice() {
    return /Android/i.test(navigator.userAgent || '');
  }

  function isIOSDevice() {
    return /iPhone|iPad|iPod/i.test(navigator.userAgent || '');
  }

  function getDownloadHref() {
    return APP_CONFIG.playStoreUrl && APP_CONFIG.playStoreUrl.trim()
      ? APP_CONFIG.playStoreUrl.trim()
      : APP_CONFIG.apkUrl;
  }

  function getAbsoluteDownloadUrl() {
    var href = getDownloadHref();
    if (/^https?:\/\//i.test(href)) return href;
    try {
      return new URL(href, window.location.href).href;
    } catch (e) {
      return 'https://senaivest.com.br/' + href.replace(/^\//, '');
    }
  }

  function isDismissedRecently() {
    try {
      var until = Number(localStorage.getItem(DISMISS_STORAGE_KEY) || '0');
      return until > Date.now();
    } catch (e) {
      return false;
    }
  }

  function saveDismissed() {
    try {
      var until = Date.now() + DISMISS_DAYS * 24 * 60 * 60 * 1000;
      localStorage.setItem(DISMISS_STORAGE_KEY, String(until));
    } catch (e) {}
  }

  function hideBanner() {
    var banner = document.getElementById('app-download-notif');
    if (banner) {
      banner.classList.remove('show');
    }
  }

  function showBanner() {
    if (isRunningInsideNativeApp() || isDismissedRecently()) return;
    var banner = document.getElementById('app-download-notif');
    if (!banner) return;

    // Não sobrepor enquanto o banner de cookies estiver aberto
    var cookieBanner = document.getElementById('cookie-banner');
    if (cookieBanner && cookieBanner.classList.contains('show')) {
      return;
    }

    banner.classList.add('show');
  }

  window.fecharNotificacaoApp = function (lembrarDepois) {
    hideBanner();
    if (lembrarDepois !== false) {
      saveDismissed();
    }
  };

  window.iniciarDownloadAppAndroid = function () {
    var href = getDownloadHref();
    if (APP_CONFIG.playStoreUrl && APP_CONFIG.playStoreUrl.trim()) {
      window.open(href, '_blank', 'noopener,noreferrer');
      return;
    }

    var a = document.createElement('a');
    a.href = href;
    a.setAttribute('download', APP_CONFIG.apkFileName);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  window.abrirModalBaixarApp = function () {
    if (isRunningInsideNativeApp()) return;

    hideBanner();

    // Atualizar textos e links conforme configuração (APK direto ou Google Play)
    var isPlayStore = !!(APP_CONFIG.playStoreUrl && APP_CONFIG.playStoreUrl.trim());
    var versionEl = document.getElementById('app-modal-version-badge');
    var primaryBtnLabel = document.getElementById('app-modal-download-label');
    var apkStepsBox = document.getElementById('app-modal-apk-steps');
    var iosTipBox = document.getElementById('app-modal-ios-tip');
    var qrContainer = document.getElementById('app-modal-qrcode');

    if (versionEl) {
      versionEl.textContent = 'v' + APP_CONFIG.version + ' • Android 6.0+ • ' + APP_CONFIG.apkSizeLabel;
    }
    if (primaryBtnLabel) {
      primaryBtnLabel.textContent = isPlayStore
        ? 'Baixar na Google Play Store'
        : 'Baixar Aplicativo Android (.APK)';
    }
    if (apkStepsBox) {
      apkStepsBox.style.display = isPlayStore ? 'none' : 'block';
    }
    if (iosTipBox) {
      iosTipBox.style.display = isIOSDevice() ? 'flex' : 'flex';
    }

    // Gerar QR Code apontando para o download direto no celular
    if (qrContainer && typeof window.QRCode !== 'undefined') {
      qrContainer.innerHTML = '';
      try {
        new window.QRCode(qrContainer, {
          text: getAbsoluteDownloadUrl(),
          width: 128,
          height: 128,
          colorDark: '#0b2341',
          colorLight: '#ffffff',
          correctLevel: window.QRCode.CorrectLevel.M
        });
      } catch (e) {}
    }

    if (typeof window.openModal === 'function') {
      window.openModal('modal-baixar-app');
    } else {
      var modal = document.getElementById('modal-baixar-app');
      if (modal) modal.classList.add('active');
    }
  };

  function setupBannerContent() {
    var ctaBtn = document.getElementById('app-notif-cta-btn');
    var descEl = document.getElementById('app-notif-desc');

    if (APP_CONFIG.playStoreUrl && APP_CONFIG.playStoreUrl.trim()) {
      if (ctaBtn) ctaBtn.textContent = 'Baixar na Play Store';
    } else if (isAndroidDevice()) {
      if (ctaBtn) ctaBtn.textContent = 'Baixar APK';
      if (descEl) {
        descEl.textContent = 'Instale o SenaiVest no seu Android com câmera QR e PDF nativos.';
      }
    } else if (isIOSDevice()) {
      if (ctaBtn) ctaBtn.textContent = 'Ver Como Instalar';
      if (descEl) {
        descEl.textContent = 'App Android disponível e atalho rápido para Tela de Início no iPhone.';
      }
    } else {
      if (ctaBtn) ctaBtn.textContent = 'Baixar no Celular';
      if (descEl) {
        descEl.textContent = 'Escaneie o QR Code ou baixe o APK oficial para usar no laboratório.';
      }
    }
  }

  function init() {
    // Nunca exibir notificação ou botão de download dentro do próprio aplicativo Android
    if (isRunningInsideNativeApp()) {
      var topBtn = document.getElementById('btn-top-baixar-app');
      if (topBtn) topBtn.style.display = 'none';
      var notif = document.getElementById('app-download-notif');
      if (notif) notif.style.display = 'none';
      return;
    }

    setupBannerContent();

    // Exibir notificação suave após 2.5s
    setTimeout(showBanner, 2500);

    // Se o usuário aceitar/fechar o banner de cookies depois, mostrar a notificação do app em seguida
    var cookieBanner = document.getElementById('cookie-banner');
    if (cookieBanner && typeof MutationObserver !== 'undefined') {
      var observer = new MutationObserver(function () {
        if (!cookieBanner.classList.contains('show')) {
          setTimeout(showBanner, 1200);
          observer.disconnect();
        }
      });
      observer.observe(cookieBanner, { attributes: true, attributeFilter: ['class'] });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
