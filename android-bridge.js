/**
 * SenaiVest Android Native Bridge (Capacitor)
 * Ativo apenas dentro do aplicativo nativo Android.
 * No navegador web tradicional (senaivest.com.br), não altera nenhum comportamento.
 */
(function () {
  'use strict';

  var cap = window.Capacitor;
  if (!cap || typeof cap.isNativePlatform !== 'function' || !cap.isNativePlatform()) {
    return;
  }

  document.documentElement.classList.add('capacitor-native', 'capacitor-android');

  // 1. Configurar StatusBar e esconder SplashScreen após carregamento inicial
  function initNativeChrome() {
    var plugins = cap.Plugins || {};
    if (plugins.StatusBar) {
      try {
        plugins.StatusBar.setOverlaysWebView({ overlay: false }).catch(function () {});
        plugins.StatusBar.setBackgroundColor({ color: '#0b2341' }).catch(function () {});
        plugins.StatusBar.setStyle({ style: 'DARK' }).catch(function () {});
      } catch (e) {}
    }
    if (plugins.SplashScreen) {
      setTimeout(function () {
        try {
          plugins.SplashScreen.hide({ fadeOutDuration: 300 }).catch(function () {});
        } catch (e) {}
      }, 300);
    }
  }

  // 2. Toast discreto para confirmação de saída no botão Voltar do Android
  var lastBackPress = 0;
  function showBackToast(message) {
    var existing = document.getElementById('sv-android-toast');
    if (existing) existing.remove();
    var toast = document.createElement('div');
    toast.id = 'sv-android-toast';
    toast.textContent = message;
    toast.style.cssText =
      'position:fixed;bottom:28px;left:50%;transform:translateX(-50%);' +
      'background:rgba(11,35,65,0.94);color:#fff;padding:10px 18px;border-radius:999px;' +
      'font-size:13px;font-weight:600;z-index:999999;box-shadow:0 8px 24px rgba(0,0,0,0.28);' +
      'pointer-events:none;white-space:nowrap;';
    document.body.appendChild(toast);
    setTimeout(function () {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 2000);
  }

  // 3. Tratar botão físico/gesto Voltar do Android
  function initBackButton() {
    var appPlugin = cap.Plugins && cap.Plugins.App;
    if (!appPlugin || typeof appPlugin.addListener !== 'function') return;

    appPlugin.addListener('backButton', function () {
      // Fechar modal aberto mais recente primeiro
      var activeModals = document.querySelectorAll('.modal.active');
      if (activeModals && activeModals.length > 0) {
        var topModal = activeModals[activeModals.length - 1];
        if (topModal.id && typeof window.closeModal === 'function') {
          window.closeModal(topModal.id);
        } else {
          topModal.classList.remove('active');
        }
        return;
      }

      // Fechar menu lateral mobile se estiver aberto
      var openSidebar = document.querySelector('.sidebar.open, .sidebar.active, .mobile-sidebar.open');
      if (openSidebar) {
        openSidebar.classList.remove('open', 'active');
        return;
      }

      // Navegar pela pilha do App-First Shell (fechar busca, voltar sub-tela ou retornar ao Início)
      if (window.SenaiVestAppShell && typeof window.SenaiVestAppShell.handleBack === 'function') {
        if (window.SenaiVestAppShell.handleBack()) {
          return;
        }
      }

      // Confirmar saída com toque duplo em 2 segundos
      var now = Date.now();
      if (now - lastBackPress < 2000) {
        if (typeof appPlugin.exitApp === 'function') {
          appPlugin.exitApp();
        }
      } else {
        lastBackPress = now;
        showBackToast('Toque em Voltar novamente para sair');
      }
    });
  }

  // 4. Ponte nativa para impressão/PDF (window.open('', '_blank') + document.write + window.print)
  // Permite que relatórios, fichas e etiquetas QR do SenaiVest abram o diálogo nativo de
  // Impressão / Salvar em PDF do Android mesmo dentro da WebView.
  function initNativePrintBridge() {
    var nativeBridge = window.SenaiVestAndroid;
    if (!nativeBridge || typeof nativeBridge.printHtml !== 'function') return;

    var originalOpen = window.open ? window.open.bind(window) : null;

    window.open = function (url, target, features) {
      // Se for uma URL externa real (http/https), abrir no navegador externo do Android
      if (url && typeof url === 'string' && /^https?:\/\//i.test(url)) {
        if (typeof nativeBridge.openExternalUrl === 'function') {
          nativeBridge.openExternalUrl(url);
          return null;
        }
        return originalOpen ? originalOpen(url, target, features) : null;
      }

      // Se for janela em branco usada para gerar HTML de impressão/PDF
      if (!url || url === '' || url === 'about:blank') {
        var chunks = [];
        var printed = false;

        function triggerNativePrint() {
          if (printed) return;
          var html = chunks.join('');
          if (!html.trim()) return;
          printed = true;

          var titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
          var jobName = titleMatch && titleMatch[1]
            ? titleMatch[1].replace(/\s+/g, ' ').trim()
            : 'SenaiVest_Documento';

          // Remover chamada recursiva de window.print() inline do HTML ao renderizar para PrintManager
          var cleanHtml = html
            .replace(/window\.onload\s*=\s*function\s*\(\)\s*\{\s*window\.print\(\);\s*\};?/gi, '')
            .replace(/setTimeout\s*\(\s*function\s*\(\)\s*\{\s*window\.print\(\);\s*\}\s*,\s*\d+\s*\);?/gi, '');

          try {
            nativeBridge.printHtml(cleanHtml, jobName);
          } catch (err) {
            console.error('[SenaiVestAndroid] Erro ao acionar impressão nativa:', err);
          }
        }

        var virtualWin = {
          closed: false,
          focus: function () {},
          close: function () {
            virtualWin.closed = true;
          },
          print: function () {
            triggerNativePrint();
          },
          document: {
            open: function () {
              chunks = [];
              printed = false;
            },
            write: function (str) {
              if (typeof str === 'string') chunks.push(str);
            },
            writeln: function (str) {
              if (typeof str === 'string') chunks.push(str + '\n');
            },
            close: function () {
              // Se o HTML escrito tiver botão de impressão ou auto-print, acionar o PrintManager nativo
              setTimeout(triggerNativePrint, 120);
            }
          }
        };

        return virtualWin;
      }

      return originalOpen ? originalOpen(url, target, features) : null;
    };

    // Também suportar window.print() direto na página principal
    window.print = function () {
      try {
        nativeBridge.printCurrentPage(document.title || 'SenaiVest');
      } catch (err) {
        console.error('[SenaiVestAndroid] Erro ao imprimir página:', err);
      }
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      initNativeChrome();
      initBackButton();
      initNativePrintBridge();
    });
  } else {
    initNativeChrome();
    initBackButton();
    initNativePrintBridge();
  }
})();
