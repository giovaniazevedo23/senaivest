/**
 * SenaiVest — Controlador do Shell App-First (Android APK + Mobile Web)
 * v6.4:
 * - Tela inicial nativa por perfil com grade de botões de ação rápida (sem barras gigantes)
 * - Busca instantânea efetiva em todo o aplicativo (Materiais, Salas, Planos, Boletins e Ações)
 * - Navegação inferior Material 3, App Bar fixa com botão Voltar real e Hub "Mais"
 * - Proteção garantida contra travamento de rolagem vertical
 * Mantém 100% intacto o layout desktop (> 900px) e toda a lógica Firebase do SenaiVest.
 */
(function () {
  'use strict';

  var VIEW_TITLES = {
    'view-dashboard-coord': 'SenaiVest',
    'view-dashboard-prof': 'SenaiVest',
    'view-salas': 'Salas & Estoque',
    'view-sala-detalhe': 'Almoxarifado',
    'view-aquisicao': 'Setor de Compras',
    'view-planos': 'Planos de Aula',
    'view-diario-classe': 'Diário & Bancadas',
    'view-checkin-bancada': 'Check-in Bancadas',
    'view-relatorio-semanal': 'Relatório Semanal',
    'view-cadastro-prof': 'Professores',
    'view-cadastro-alunos': 'Alunos & QR',
    'view-monitoramento': 'Monitoramento',
    'view-acompanhamento': 'Acompanhamento',
    'view-processos': 'Meus Boletins',
    'view-boletim-form': 'Novo Boletim',
    'view-notificacoes': 'Mural de Avisos',
    'view-perfil': 'Meu Perfil',
    'view-historia': 'Nossa História',
    'view-gerar-qr': 'Meus QR Codes',
    'view-leitor-qr': 'Leitor QR Code',
    'view-relatorios': 'Relatórios',
    'view-aluno-bancada': 'Minha Bancada',
    'view-aluno-retalhos': 'Estoque Circular',
    'view-aluno-ranking': 'Ranking',
    'view-app-hub': 'Mais Módulos'
  };

  var ROLE_BOTTOM_TABS = {
    'Coordenação': [
      { id: 'view-dashboard-coord', label: 'Início', icon: 'home' },
      { id: 'view-salas', label: 'Salas', icon: 'inventory_2' },
      { id: 'view-aquisicao', label: 'Compras', icon: 'shopping_bag' },
      { id: 'view-planos', label: 'Planos', icon: 'menu_book' },
      { id: 'view-app-hub', label: 'Mais', icon: 'grid_view' }
    ],
    'Professor': [
      { id: 'view-dashboard-prof', label: 'Início', icon: 'home' },
      { id: 'view-salas', label: 'Salas', icon: 'inventory_2' },
      { id: 'view-diario-classe', label: 'Bancadas', icon: 'fact_check' },
      { id: 'view-planos', label: 'Planos', icon: 'menu_book' },
      { id: 'view-app-hub', label: 'Mais', icon: 'grid_view' }
    ],
    'Aluno': [
      { id: 'view-aluno-bancada', label: 'Bancada', icon: 'precision_manufacturing' },
      { id: 'view-aluno-retalhos', label: 'Retalhos', icon: 'recycling' },
      { id: 'view-aluno-ranking', label: 'Ranking', icon: 'emoji_events' },
      { id: 'view-notificacoes', label: 'Avisos', icon: 'campaign' },
      { id: 'view-app-hub', label: 'Mais', icon: 'grid_view' }
    ]
  };

  var navHistory = [];
  var currentViewId = '';
  var lastRenderedRole = '';
  var searchActiveFilter = 'todos';
  var profStockExpanded = false;

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function escapeJsAttr(str) {
    return String(str == null ? '' : str)
      .replace(/\\/g, '\\\\')
      .replace(/'/g, "\\'")
      .replace(/"/g, '&quot;');
  }

  function normalizeSearchText(str) {
    return String(str == null ? '' : str)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
  }

  function getGreeting() {
    var h = new Date().getHours();
    if (h < 12) return 'Bom dia';
    if (h < 18) return 'Boa tarde';
    return 'Boa noite';
  }

  function getFirstName(fullName) {
    var clean = String(fullName || '')
      .replace(/^\s*(prof(\(a\)|a)?\.?|coord(\.|enação)?|dr(\(a\)|a)?\.?)\s+/i, '')
      .trim();
    if (!clean) return 'Usuário';
    return clean.split(/\s+/)[0];
  }

  function getCurrentUserSafe() {
    if (typeof window.currentUser !== 'undefined' && window.currentUser) {
      return window.currentUser;
    }
    var roleText = (document.getElementById('sidebar-role') || {}).textContent || '';
    var nameText = (document.getElementById('sidebar-name') || {}).textContent || '';
    var avatarText = (document.getElementById('sidebar-avatar') || {}).textContent || 'SV';
    var idText = (document.getElementById('profile-id') || {}).textContent || '';
    if (!roleText && !nameText) return null;
    return {
      role: roleText.trim(),
      nome: nameText.trim(),
      avatar: avatarText.trim(),
      id: idText.trim()
    };
  }

  function normalizeRole(roleRaw) {
    var r = String(roleRaw || '').toLowerCase();
    if (r.indexOf('coord') !== -1) return 'Coordenação';
    if (r.indexOf('alun') !== -1) return 'Aluno';
    return 'Professor';
  }

  function getHomeViewForRole(role) {
    var tabs = ROLE_BOTTOM_TABS[role] || ROLE_BOTTOM_TABS['Professor'];
    return tabs[0].id;
  }

  function isPrimaryTab(viewId, role) {
    var tabs = ROLE_BOTTOM_TABS[role] || ROLE_BOTTOM_TABS['Professor'];
    for (var i = 0; i < tabs.length; i++) {
      if (tabs[i].id === viewId) return true;
    }
    return false;
  }

  function getInitials(name) {
    var cleaned = String(name || 'SV')
      .replace(/^\s*(prof(\(a\)|a)?\.?|coord(\.|enação)?|dr(\(a\)|a)?\.?)\s+/i, '')
      .trim();
    var parts = cleaned.split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'SV';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function getActiveViewEl() {
    return document.querySelector('.views-container .view.active') || document.querySelector('.view.active');
  }

  function ensureScrollUnlocked() {
    var openModals = document.querySelectorAll('.modal.active');
    var searchSheet = document.getElementById('sv-search-sheet');
    var toolsSheet = document.getElementById('sv-tools-sheet');
    var searchOpen = !!(searchSheet && searchSheet.classList.contains('open'));
    var toolsOpen = !!(toolsSheet && toolsSheet.classList.contains('open'));
    if ((!openModals || openModals.length === 0) && !searchOpen && !toolsOpen) {
      document.body.classList.remove('modal-open', 'sv-search-sheet-open', 'sv-tools-sheet-open');
      document.body.style.overflow = '';
      document.body.style.position = '';
      document.body.style.top = '';
      document.documentElement.style.overflow = '';
    }
  }

  /* ==========================================================================
     0. MENU DROPDOWN "FERRAMENTAS" (WEB DESKTOP) & CENTRAL DE FERRAMENTAS (APP)
     ========================================================================== */
  window.svCloseToolsMenus = function () {
    document.querySelectorAll('.sv-tools-dropdown.open').forEach(function (dd) {
      dd.classList.remove('open');
    });
  };

  window.svToggleToolsMenu = function (btn, ev) {
    if (ev && typeof ev.stopPropagation === 'function') ev.stopPropagation();
    var dd = btn && btn.closest ? btn.closest('.sv-tools-dropdown') : null;
    if (!dd) return;
    var wasOpen = dd.classList.contains('open');
    window.svCloseToolsMenus();
    if (!wasOpen) {
      dd.classList.add('open');
    }
  };

  document.addEventListener('click', function (e) {
    if (!e.target || !e.target.closest || !e.target.closest('.sv-tools-dropdown')) {
      window.svCloseToolsMenus();
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      window.svCloseToolsMenus();
      closeToolsSheet();
    }
  });

  /* ==========================================================================
     0.B LOGIN NATIVO DO APLICATIVO ANDROID (SEM ESPELHAR A TELA DO SITE)
     ========================================================================== */
  var nativeLoginRole = 'Professor';
  try {
    var savedRole = localStorage.getItem('sv_app_last_role');
    if (savedRole === 'Professor' || savedRole === 'Coordenação' || savedRole === 'Aluno') {
      nativeLoginRole = savedRole;
    }
  } catch (e) {}

  var ROLE_LOGIN_META = {
    'Professor': {
      label: 'ID do Professor',
      placeholder: 'Ex: PROF-1234',
      icon: 'school'
    },
    'Coordenação': {
      label: 'ID da Coordenação',
      placeholder: 'Ex: 45678',
      icon: 'manage_accounts'
    },
    'Aluno': {
      label: 'Matrícula do Aluno',
      placeholder: 'Ex: ALUNO-1234',
      icon: 'face'
    }
  };

  function setNativeLoginRole(role) {
    if (!ROLE_LOGIN_META[role]) role = 'Professor';
    nativeLoginRole = role;
    try { localStorage.setItem('sv_app_last_role', role); } catch (e) {}

    var meta = ROLE_LOGIN_META[role];
    var tabs = document.querySelectorAll('#sv-native-login .sv-nlogin-tab');
    tabs.forEach(function (t) {
      t.classList.toggle('active', t.getAttribute('data-role') === role);
    });
    var lbl = document.getElementById('sv-nlogin-id-label');
    var inp = document.getElementById('sv-nlogin-id');
    var prefixEl = document.getElementById('sv-nlogin-prefix');
    if (lbl) lbl.textContent = meta.label;
    if (prefixEl) {
      var showProfPrefix = (role === 'Professor');
      prefixEl.style.display = showProfPrefix ? 'inline-flex' : 'none';
      if (inp) {
        inp.classList.toggle('has-prefix', showProfPrefix);
        inp.placeholder = showProfPrefix ? 'Ex: 1234 (só o número)' : meta.placeholder;
      }
    } else if (inp) {
      inp.placeholder = meta.placeholder;
    }

    // Garantir que o botão nunca fique travado ao trocar de aba/perfil
    var submitBtn = document.getElementById('sv-nlogin-submit');
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerHTML = '<span>Entrar</span><span class="material-icons-outlined">arrow_forward</span>';
    }
    var legacyBtn = document.getElementById('btn-entrar');
    if (legacyBtn) {
      legacyBtn.disabled = false;
      legacyBtn.innerText = 'Entrar no Sistema';
    }

    var hiddenRole = document.getElementById('login-role');
    if (hiddenRole) hiddenRole.value = role;
  }

  function syncNativeLoginVisibility() {
    var nativeEl = document.getElementById('sv-native-login');
    if (!nativeEl) return;
    var loginScreen = document.getElementById('login-screen');
    var appContainer = document.getElementById('app-container');
    var cadastroScreen = document.getElementById('cadastro-screen');

    var isAppActive = !!(appContainer && appContainer.classList.contains('active'));
    var isCadastroActive = !!(cadastroScreen && cadastroScreen.classList.contains('active'));
    var isLoginActive = !!(loginScreen && loginScreen.classList.contains('active'));

    var shouldShow = isLoginActive && !isAppActive && !isCadastroActive;
    var wasShown = nativeEl.classList.contains('active');
    nativeEl.classList.toggle('active', shouldShow);
    document.body.classList.toggle('sv-native-login-active', shouldShow);

    // Ao voltar para a tela de login (ex.: após logout), destravar botão e limpar senha
    if (shouldShow && !wasShown) {
      var submitBtn = document.getElementById('sv-nlogin-submit');
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = '<span>Entrar</span><span class="material-icons-outlined">arrow_forward</span>';
      }
      var legacyBtn = document.getElementById('btn-entrar');
      if (legacyBtn) {
        legacyBtn.disabled = false;
        legacyBtn.innerText = 'Entrar no Sistema';
      }
      var sInp = document.getElementById('sv-nlogin-senha');
      if (sInp) sInp.value = '';
    }

    // Sincronizar status Firebase
    var fbSrc = document.getElementById('firebase-login-badge');
    var fbPill = document.getElementById('sv-nlogin-fb-pill');
    if (fbSrc && fbPill) {
      var isOnline = fbSrc.classList.contains('online') || fbSrc.classList.contains('connected');
      var isOffline = fbSrc.classList.contains('offline') || fbSrc.classList.contains('error');
      fbPill.className = 'sv-nlogin-fb-pill ' + (isOffline ? 'offline' : (isOnline ? 'online' : 'syncing'));
      var txt = fbPill.querySelector('.sv-nlogin-fb-text');
      if (txt) {
        txt.textContent = isOffline ? 'Modo offline' : (isOnline ? 'Sincronizado com o site' : 'Conectando...');
      }
    }
  }

  function mountNativeLogin() {
    if (document.getElementById('sv-native-login')) return;
    var el = document.createElement('div');
    el.id = 'sv-native-login';
    el.className = 'sv-native-login-screen';
    el.innerHTML =
      '<div class="sv-nlogin-inner">' +
        '<div class="sv-nlogin-brand">' +
          '<div class="sv-nlogin-logo-wrap"><img src="logo.png" alt="SenaiVest"></div>' +
          '<h1 class="sv-nlogin-title">SenaiVest</h1>' +
          '<p class="sv-nlogin-sub">Gestão Laboratorial &amp; Estoque</p>' +
          '<div id="sv-nlogin-fb-pill" class="sv-nlogin-fb-pill syncing">' +
            '<span class="sv-nlogin-fb-dot"></span>' +
            '<span class="sv-nlogin-fb-text">Conectando...</span>' +
          '</div>' +
        '</div>' +
        '<div class="sv-nlogin-card">' +
          '<div class="sv-nlogin-tabs" role="tablist" aria-label="Perfil de acesso">' +
            '<button type="button" class="sv-nlogin-tab" data-role="Professor"><span class="material-icons-outlined">school</span><span>Professor</span></button>' +
            '<button type="button" class="sv-nlogin-tab" data-role="Coordenação"><span class="material-icons-outlined">manage_accounts</span><span>Coord.</span></button>' +
            '<button type="button" class="sv-nlogin-tab" data-role="Aluno"><span class="material-icons-outlined">face</span><span>Aluno</span></button>' +
          '</div>' +
          '<form id="sv-nlogin-form" autocomplete="on">' +
            '<div class="sv-nlogin-field">' +
              '<label id="sv-nlogin-id-label" for="sv-nlogin-id">ID do Professor</label>' +
              '<div class="sv-nlogin-input-wrap">' +
                '<span class="material-icons-outlined sv-nlogin-field-icon">badge</span>' +
                '<span id="sv-nlogin-prefix" class="sv-nlogin-prefix">PROF-</span>' +
                '<input type="text" id="sv-nlogin-id" placeholder="Ex: 1234" autocomplete="username" autocapitalize="characters" required>' +
              '</div>' +
            '</div>' +
            '<div class="sv-nlogin-field">' +
              '<label for="sv-nlogin-senha">Senha</label>' +
              '<div class="sv-nlogin-input-wrap">' +
                '<span class="material-icons-outlined sv-nlogin-field-icon">lock</span>' +
                '<input type="password" id="sv-nlogin-senha" placeholder="Digite sua senha" autocomplete="current-password" required>' +
                '<button type="button" class="sv-nlogin-eye" id="sv-nlogin-eye" aria-label="Mostrar senha">' +
                  '<span class="material-icons-outlined">visibility</span>' +
                '</button>' +
              '</div>' +
            '</div>' +
            '<div class="sv-nlogin-help-row">' +
              '<button type="button" class="sv-nlogin-link-btn" onclick="if(typeof openRecuperarIdModal===\'function\') openRecuperarIdModal()">Esqueci o ID</button>' +
              '<button type="button" class="sv-nlogin-link-btn" onclick="if(typeof openRecuperarSenhaModal===\'function\') openRecuperarSenhaModal()">Esqueci a senha</button>' +
            '</div>' +
            '<button type="submit" id="sv-nlogin-submit" class="sv-nlogin-submit">' +
              '<span>Entrar</span>' +
              '<span class="material-icons-outlined">arrow_forward</span>' +
            '</button>' +
          '</form>' +
        '</div>' +
        '<div class="sv-nlogin-footer">' +
          '<span>Não possui acesso?</span>' +
          '<button type="button" class="sv-nlogin-register-btn" onclick="if(typeof showCadastro===\'function\') showCadastro()">Criar conta</button>' +
        '</div>' +
      '</div>';

    document.body.appendChild(el);

    el.querySelectorAll('.sv-nlogin-tab').forEach(function (tab) {
      tab.addEventListener('click', function () {
        setNativeLoginRole(tab.getAttribute('data-role'));
      });
    });

    var eyeBtn = document.getElementById('sv-nlogin-eye');
    var passInp = document.getElementById('sv-nlogin-senha');
    if (eyeBtn && passInp) {
      eyeBtn.addEventListener('click', function () {
        var isPwd = passInp.type === 'password';
        passInp.type = isPwd ? 'text' : 'password';
        var ic = eyeBtn.querySelector('.material-icons-outlined');
        if (ic) ic.textContent = isPwd ? 'visibility_off' : 'visibility';
      });
    }

    var nForm = document.getElementById('sv-nlogin-form');
    if (nForm) {
      nForm.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var rawId = ((document.getElementById('sv-nlogin-id') || {}).value || '').trim().toUpperCase();
        var senhaVal = (document.getElementById('sv-nlogin-senha') || {}).value || '';
        if (!rawId || !senhaVal) return;

        // Prefixo automático PROF- para professores (não exige digitar PROF-)
        var idVal = rawId;
        if (nativeLoginRole === 'Professor' && idVal.indexOf('PROF-') !== 0) {
          idVal = 'PROF-' + idVal.replace(/^PROF[\s_-]*/i, '');
        }

        var legacyRole = document.getElementById('login-role');
        var legacyId = document.getElementById('login-id');
        var legacySenha = document.getElementById('login-senha');
        var legacyForm = document.getElementById('login-form');
        var legacyBtn = document.getElementById('btn-entrar');
        var submitBtn = document.getElementById('sv-nlogin-submit');

        if (legacyBtn) legacyBtn.disabled = false;
        if (legacyRole) legacyRole.value = nativeLoginRole;
        if (legacyId) legacyId.value = idVal;
        if (legacySenha) legacySenha.value = senhaVal;

        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.innerHTML = '<span>Entrando...</span>';
        }

        if (legacyForm) {
          legacyForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
        }

        // Restaurar botão caso o login falhe (ex: senha inválida)
        setTimeout(function () {
          var appEl = document.getElementById('app-container');
          if (submitBtn && (!appEl || !appEl.classList.contains('active'))) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = '<span>Entrar</span><span class="material-icons-outlined">arrow_forward</span>';
          }
        }, 1800);
      });
    }

    setNativeLoginRole(nativeLoginRole);
    syncNativeLoginVisibility();
  }

  /* ==========================================================================
     0.C CENTRAL DE FERRAMENTAS (BOTTOM SHEET NATIVO DO APP)
     ========================================================================== */
  function ensureToolsSheetMounted() {
    if (document.getElementById('sv-tools-sheet')) return;
    var sheet = document.createElement('div');
    sheet.id = 'sv-tools-sheet';
    sheet.className = 'sv-tools-sheet';
    sheet.innerHTML =
      '<div class="sv-tools-sheet-backdrop" onclick="window.SenaiVestAppShell.closeTools()"></div>' +
      '<div class="sv-tools-sheet-panel" role="dialog" aria-label="Central de Ferramentas">' +
        '<div class="sv-tools-sheet-handle"></div>' +
        '<div class="sv-tools-sheet-head">' +
          '<div>' +
            '<h3>Central de Ferramentas</h3>' +
            '<p>Ações rápidas de leitura, fichas e gestão</p>' +
          '</div>' +
          '<button type="button" class="sv-tools-sheet-close" onclick="window.SenaiVestAppShell.closeTools()" aria-label="Fechar">' +
            '<span class="material-icons-outlined">close</span>' +
          '</button>' +
        '</div>' +
        '<div id="sv-tools-sheet-body" class="sv-tools-sheet-body"></div>' +
      '</div>';
    document.body.appendChild(sheet);
  }

  function renderToolsSheetBody() {
    var body = document.getElementById('sv-tools-sheet-body');
    if (!body) return;
    var user = getCurrentUserSafe() || { role: 'Professor' };
    var role = normalizeRole(user.role);

    var groups = [];
    if (role === 'Coordenação') {
      groups = [
        {
          title: 'Leitura & Captura',
          items: [
            { label: 'Leitor Código de Barras', sub: 'Dar saída ou registrar avaria', icon: 'qr_code_scanner', bg: '#e0f2fe', color: '#0369a1', run: 'window.abrirModalLeitorCodigoBarras()' },
            { label: 'Material Impresso (Foto)', sub: 'Fotografar ficha preenchida', icon: 'document_scanner', bg: '#f0f9ff', color: '#0284c7', run: 'window.abrirModalMaterialImpressoFoto()' }
          ]
        },
        {
          title: 'Impressão & Relatórios',
          items: [
            { label: 'Etiquetas de Barras', sub: 'Imprimir etiquetas do estoque', icon: 'qr_code', bg: '#f3e8ff', color: '#7e22ce', run: 'window.imprimirEtiquetasCodigoBarrasMateriais()' },
            { label: 'Imprimir Ficha de Aula', sub: 'Modelo físico em branco', icon: 'print', bg: '#f1f5f9', color: '#334155', run: 'window.imprimirFichaAulaEmBranco()' },
            { label: 'Relatório Semanal & PDF', sub: 'Indicadores e exportação', icon: 'assessment', bg: '#fef3c7', color: '#b45309', run: "window.SenaiVestAppShell.openModule('view-relatorio-semanal')" }
          ]
        },
        {
          title: 'Cadastros Rápidos',
          items: [
            { label: 'Cadastrar Produto', sub: 'Adicionar item ao almoxarifado', icon: 'add_box', bg: '#dcfce7', color: '#047857', run: "openModal('novo-produto-modal')" },
            { label: 'Cadastrar Almoxarifado', sub: 'Criar nova sala prática', icon: 'add_business', bg: '#e0e7ff', color: '#3730a3', run: "openModal('nova-sala-modal')" }
          ]
        }
      ];
    } else if (role === 'Aluno') {
      groups = [
        {
          title: 'Ações do Aluno',
          items: [
            { label: 'Ler QR Code da Bancada', sub: 'Fazer check-in ou devolver ferramenta', icon: 'qr_code_scanner', bg: '#e0f2fe', color: '#0369a1', run: "window.SenaiVestAppShell.openModule('view-leitor-qr')" },
            { label: 'Meu QR Code', sub: 'Cartão de identificação rápida', icon: 'qr_code_2', bg: '#e0e7ff', color: '#3730a3', run: "window.SenaiVestAppShell.openModule('view-gerar-qr')" }
          ]
        }
      ];
    } else {
      groups = [
        {
          title: 'Leitura & Captura',
          items: [
            { label: 'Leitor Código de Barras', sub: 'Dar saída ou registrar avaria', icon: 'qr_code_scanner', bg: '#e0f2fe', color: '#0369a1', run: 'window.abrirModalLeitorCodigoBarras()' },
            { label: 'Material Impresso (Foto)', sub: 'Enviar ficha preenchida por câmera', icon: 'document_scanner', bg: '#f0f9ff', color: '#0284c7', run: 'window.abrirModalMaterialImpressoFoto()' }
          ]
        },
        {
          title: 'Fichas & Kits',
          items: [
            { label: 'Kits de Aula', sub: 'Separar materiais com baixa automática', icon: 'inventory', bg: '#dcfce7', color: '#047857', run: 'window.abrirModalKitsAula()' },
            { label: 'Imprimir Ficha de Aula', sub: 'Gerar ficha física em branco', icon: 'print', bg: '#f1f5f9', color: '#334155', run: 'window.imprimirFichaAulaEmBranco()' },
            { label: 'Etiquetas de Barras', sub: 'Imprimir etiquetas dos materiais', icon: 'qr_code', bg: '#f3e8ff', color: '#7e22ce', run: 'window.imprimirEtiquetasCodigoBarrasMateriais()' }
          ]
        },
        {
          title: 'Ações Rápidas',
          items: [
            { label: 'Novo Plano de Aula', sub: 'Agendar aula e reservar insumos', icon: 'post_add', bg: '#e0e7ff', color: '#3730a3', run: 'openPlanoModal()' },
            { label: 'Novo Boletim', sub: 'Registrar ocorrência ou reposição', icon: 'report_problem', bg: '#fee2e2', color: '#dc2626', run: "nav('view-boletins-novo')" }
          ]
        }
      ];
    }

    body.innerHTML = groups.map(function (g) {
      return (
        '<div class="sv-tools-sheet-group">' +
          '<div class="sv-tools-sheet-group-title">' + escapeHtml(g.title) + '</div>' +
          '<div class="sv-tools-sheet-list">' +
            g.items.map(function (it) {
              return (
                '<button type="button" class="sv-tools-sheet-item" onclick="window.SenaiVestAppShell.closeTools(); ' + it.run + '">' +
                  '<span class="sv-tools-sheet-icon" style="background:' + it.bg + '; color:' + it.color + ';">' +
                    '<span class="material-icons-outlined">' + it.icon + '</span>' +
                  '</span>' +
                  '<span class="sv-tools-sheet-text">' +
                    '<strong>' + escapeHtml(it.label) + '</strong>' +
                    '<small>' + escapeHtml(it.sub) + '</small>' +
                  '</span>' +
                  '<span class="material-icons-outlined sv-tools-sheet-chevron">chevron_right</span>' +
                '</button>'
              );
            }).join('') +
          '</div>' +
        '</div>'
      );
    }).join('');
  }

  function openToolsSheet() {
    ensureToolsSheetMounted();
    renderToolsSheetBody();
    var sheet = document.getElementById('sv-tools-sheet');
    if (sheet) {
      sheet.classList.add('open');
      document.body.classList.add('sv-tools-sheet-open');
    }
  }

  function closeToolsSheet() {
    var sheet = document.getElementById('sv-tools-sheet');
    if (sheet) {
      sheet.classList.remove('open');
    }
    document.body.classList.remove('sv-tools-sheet-open');
    ensureScrollUnlocked();
  }

  function scrollToTopSafe() {
    var doScroll = function () {
      try {
        window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
      } catch (e) {
        window.scrollTo(0, 0);
      }
      if (document.documentElement) document.documentElement.scrollTop = 0;
      if (document.body) document.body.scrollTop = 0;
    };
    doScroll();
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(doScroll);
    }
    setTimeout(doScroll, 50);
  }

  function openView(viewId) {
    closeSearchDrawer();
    ensureScrollUnlocked();
    if (viewId === 'view-app-hub') {
      renderAppHub();
    }
    if (typeof window.nav === 'function') {
      window.nav(viewId);
    } else {
      document.querySelectorAll('.view').forEach(function (v) { v.classList.remove('active'); });
      var target = document.getElementById(viewId);
      if (target) target.classList.add('active');
      syncShellState(viewId);
    }
    scrollToTopSafe();
  }

  /* ==========================================================================
     1. TELA INICIAL NATIVA (BOTÕES COMPACTOS EM GRADE + KPIs + BUSCA DIRETA)
     ========================================================================== */
  function getAppMetrics() {
    var mats = Array.isArray(window.mockMateriais)
      ? window.mockMateriais.filter(function (m) { return m && !m.isCardAlocadoTemporario; })
      : [];
    var salas = Array.isArray(window.mockSalas) ? window.mockSalas : [];
    var planos = Array.isArray(window.mockPlanos) ? window.mockPlanos : [];
    var processos = Array.isArray(window.mockProcessos) ? window.mockProcessos : [];
    var criticos = mats.filter(function (m) { return (parseFloat(m.qtd) || 0) <= 5; }).length;
    return {
      materiais: mats.length,
      salas: salas.length,
      planos: planos.length,
      processos: processos.length,
      criticos: criticos
    };
  }

  function renderActionTile(item) {
    return (
      '<button type="button" class="sv-action-tile' + (item.featured ? ' featured' : '') + '" onclick="' + item.action + '">' +
        '<span class="sv-action-tile-icon" style="background:' + item.bg + '; color:' + item.color + ';">' +
          '<span class="material-icons-outlined">' + item.icon + '</span>' +
        '</span>' +
        '<span class="sv-action-tile-label">' + escapeHtml(item.label) + '</span>' +
      '</button>'
    );
  }

  function renderProfAppHome() {
    var root = document.getElementById('sv-prof-app-home');
    if (!root) return;

    var user = getCurrentUserSafe() || { nome: 'Professor', role: 'Professor' };
    var firstName = getFirstName(user.nome);
    var m = getAppMetrics();

    var actions = [
      {
        label: 'Ler Código',
        icon: 'qr_code_scanner',
        bg: '#0b2341',
        color: '#38bdf8',
        featured: true,
        action: 'window.abrirModalLeitorCodigoBarras()'
      },
      {
        label: 'Novo Plano',
        icon: 'post_add',
        bg: '#e0e7ff',
        color: '#3730a3',
        action: 'openPlanoModal()'
      },
      {
        label: 'Bancadas',
        icon: 'fact_check',
        bg: '#fef3c7',
        color: '#b45309',
        action: "window.SenaiVestAppShell.goToTab('view-diario-classe')"
      },
      {
        label: 'Ferramentas',
        icon: 'tune',
        bg: '#e0f2fe',
        color: '#0369a1',
        action: 'window.SenaiVestAppShell.openTools()'
      }
    ];

    root.innerHTML =
      '<div class="sv-home-hero">' +
        '<div class="sv-home-hero-top">' +
          '<div>' +
            '<div class="sv-home-greeting">' + getGreeting() + ',</div>' +
            '<h2 class="sv-home-username">Prof. ' + escapeHtml(firstName) + '</h2>' +
          '</div>' +
          '<button type="button" class="sv-home-scan-pill" onclick="window.abrirModalLeitorCodigoBarras()" aria-label="Ler código de barras">' +
            '<span class="material-icons-outlined">qr_code_scanner</span>' +
            '<span>Bipar</span>' +
          '</button>' +
        '</div>' +
        '<button type="button" class="sv-home-search-trigger" onclick="window.SenaiVestAppShell.openSearch()">' +
          '<span class="material-icons-outlined">search</span>' +
          '<span>Buscar material, sala, código ou plano...</span>' +
        '</button>' +
        '<div class="sv-home-kpis">' +
          '<button type="button" class="sv-kpi-pill" onclick="window.SenaiVestAppShell.goToTab(\'view-salas\')">' +
            '<strong>' + m.materiais + '</strong><span>Materiais</span>' +
          '</button>' +
          '<button type="button" class="sv-kpi-pill" onclick="window.SenaiVestAppShell.goToTab(\'view-planos\')">' +
            '<strong>' + m.planos + '</strong><span>Planos</span>' +
          '</button>' +
          '<button type="button" class="sv-kpi-pill" onclick="window.SenaiVestAppShell.goToTab(\'view-salas\')">' +
            '<strong>' + m.salas + '</strong><span>Salas</span>' +
          '</button>' +
        '</div>' +
      '</div>' +
      '<div class="sv-home-section">' +
        '<div class="sv-home-section-head">' +
          '<h3>Ações Rápidas</h3>' +
          '<button type="button" class="sv-section-link" onclick="window.SenaiVestAppShell.goToTab(\'view-app-hub\')">Ver tudo</button>' +
        '</div>' +
        '<div class="sv-action-grid">' + actions.map(renderActionTile).join('') + '</div>' +
      '</div>';
  }

  function renderCoordAppHome() {
    var root = document.getElementById('sv-coord-app-home');
    if (!root) return;

    var user = getCurrentUserSafe() || { nome: 'Coordenação', role: 'Coordenação' };
    var firstName = getFirstName(user.nome);
    var m = getAppMetrics();

    var actions = [
      {
        label: 'Ler Código',
        icon: 'qr_code_scanner',
        bg: '#0b2341',
        color: '#38bdf8',
        featured: true,
        action: 'window.abrirModalLeitorCodigoBarras()'
      },
      {
        label: 'Novo Produto',
        icon: 'add_box',
        bg: '#dcfce7',
        color: '#047857',
        action: "openModal('novo-produto-modal')"
      },
      {
        label: 'Relatórios',
        icon: 'assessment',
        bg: '#fef3c7',
        color: '#b45309',
        action: "window.SenaiVestAppShell.openModule('view-relatorio-semanal')"
      },
      {
        label: 'Ferramentas',
        icon: 'tune',
        bg: '#e0f2fe',
        color: '#0369a1',
        action: 'window.SenaiVestAppShell.openTools()'
      }
    ];

    root.innerHTML =
      '<div class="sv-home-hero">' +
        '<div class="sv-home-hero-top">' +
          '<div>' +
            '<div class="sv-home-greeting">' + getGreeting() + ',</div>' +
            '<h2 class="sv-home-username">' + escapeHtml(firstName) + '</h2>' +
          '</div>' +
          '<button type="button" class="sv-home-scan-pill" onclick="window.abrirModalLeitorCodigoBarras()" aria-label="Ler código de barras">' +
            '<span class="material-icons-outlined">qr_code_scanner</span>' +
            '<span>Bipar</span>' +
          '</button>' +
        '</div>' +
        '<button type="button" class="sv-home-search-trigger" onclick="window.SenaiVestAppShell.openSearch()">' +
          '<span class="material-icons-outlined">search</span>' +
          '<span>Buscar material, sala, plano ou boletim...</span>' +
        '</button>' +
        '<div class="sv-home-kpis">' +
          '<button type="button" class="sv-kpi-pill" onclick="window.SenaiVestAppShell.goToTab(\'view-salas\')">' +
            '<strong>' + m.materiais + '</strong><span>Materiais</span>' +
          '</button>' +
          '<button type="button" class="sv-kpi-pill" onclick="window.SenaiVestAppShell.goToTab(\'view-planos\')">' +
            '<strong>' + m.planos + '</strong><span>Planos</span>' +
          '</button>' +
          '<button type="button" class="sv-kpi-pill' + (m.criticos > 0 ? ' alert' : '') + '" onclick="window.SenaiVestAppShell.openSearch(\'materiais\')">' +
            '<strong>' + m.criticos + '</strong><span>Críticos</span>' +
          '</button>' +
        '</div>' +
      '</div>' +
      '<div class="sv-home-section">' +
        '<div class="sv-home-section-head">' +
          '<h3>Ações Rápidas</h3>' +
          '<button type="button" class="sv-section-link" onclick="window.SenaiVestAppShell.goToTab(\'view-app-hub\')">Ver módulos</button>' +
        '</div>' +
        '<div class="sv-action-grid">' + actions.map(renderActionTile).join('') + '</div>' +
      '</div>';
  }

  function renderActiveHome() {
    var user = getCurrentUserSafe();
    if (!user) return;
    var role = normalizeRole(user.role);
    if (role === 'Coordenação') {
      renderCoordAppHome();
    } else if (role === 'Professor') {
      renderProfAppHome();
      applyMobileProfStockLimit();
    }
  }

  function applyMobileProfStockLimit() {
    var oldBtn = document.getElementById('sv-prof-stock-more-btn');
    if (oldBtn && oldBtn.parentNode) oldBtn.parentNode.removeChild(oldBtn);
    return;
  }

  function _legacyApplyMobileProfStockLimitUnused() {
    if (window.innerWidth > 900 && !document.documentElement.classList.contains('capacitor-android')) {
      return;
    }
    var container = document.getElementById('prof-stock-items-container');
    if (!container) return;

    var cards = container.querySelectorAll('.prof-stock-mini-card');
    var existingBtn = document.getElementById('sv-prof-stock-more-btn');
    var searchInp = document.getElementById('prof-stock-search-input');
    var hasQuery = !!(searchInp && searchInp.value.trim().length > 0);
    var limit = 5;

    if (cards.length <= limit || profStockExpanded || hasQuery) {
      cards.forEach(function (c) { c.classList.remove('sv-mobile-hidden-card'); });
      if (existingBtn) {
        if (cards.length > limit && !hasQuery) {
          existingBtn.textContent = 'Mostrar menos';
          existingBtn.style.display = 'flex';
        } else {
          existingBtn.style.display = 'none';
        }
      }
      return;
    }

    cards.forEach(function (c, idx) {
      c.classList.toggle('sv-mobile-hidden-card', idx >= limit);
    });

    if (!existingBtn) {
      existingBtn = document.createElement('button');
      existingBtn.type = 'button';
      existingBtn.id = 'sv-prof-stock-more-btn';
      existingBtn.className = 'sv-stock-more-btn';
      existingBtn.onclick = function () {
        profStockExpanded = !profStockExpanded;
        applyMobileProfStockLimit();
      };
      container.parentNode.appendChild(existingBtn);
    }
    var visibleCount = cards.length;
    existingBtn.textContent = 'Ver todos os ' + visibleCount + ' materiais';
    existingBtn.style.display = 'flex';
  }

  /* ==========================================================================
     2. BUSCA INSTANTÂNEA EFETIVA (MATERIAIS, SALAS, PLANOS, BOLETINS E AÇÕES)
     ========================================================================== */
  function getSearchableActions(role) {
    var base = [
      {
        title: 'Leitor de Código de Barras',
        sub: 'Dar saída, baixa ou registrar avaria pela câmera',
        icon: 'qr_code_scanner',
        keywords: 'leitor codigo barras ean camera bipar saida baixa avaria scanner',
        run: function () { if (typeof window.abrirModalLeitorCodigoBarras === 'function') window.abrirModalLeitorCodigoBarras(); }
      },
      {
        title: 'Material Impresso (Foto)',
        sub: 'Fotografar e enviar ficha física de aula',
        icon: 'document_scanner',
        keywords: 'material impresso foto ficha fisica camera enviar',
        run: function () { if (typeof window.abrirModalMaterialImpressoFoto === 'function') window.abrirModalMaterialImpressoFoto(); }
      },
      {
        title: 'Kits de Aula',
        sub: 'Calcular e deduzir insumos por quantidade de alunos',
        icon: 'inventory_2',
        keywords: 'kit kits aula consumo alunos deduzir',
        run: function () { if (typeof window.abrirModalKitsAula === 'function') window.abrirModalKitsAula(); }
      },
      {
        title: 'Novo Plano de Aula',
        sub: 'Agendar aula prática, sala e insumos',
        icon: 'post_add',
        keywords: 'novo plano aula agendar reservar sala',
        run: function () { if (typeof window.openPlanoModal === 'function') window.openPlanoModal(); }
      },
      {
        title: 'Novo Boletim de Ocorrência',
        sub: 'Registrar avaria, perda ou solicitação de reposição',
        icon: 'report_problem',
        keywords: 'novo boletim ocorrencia avaria perda reposicao',
        run: function () { openView('view-boletins-novo'); }
      },
      {
        title: 'Salas Virtuais & Almoxarifados',
        sub: 'Consultar inventário completo de cada laboratório',
        icon: 'category',
        keywords: 'salas almoxarifado estoque inventario laboratorio',
        run: function () { openView('view-salas'); }
      },
      {
        title: 'Diário de Classe & Bancadas',
        sub: 'Chamada, alocação de bancadas e biblioteca',
        icon: 'fact_check',
        keywords: 'diario classe bancadas chamada frequencia certificados',
        run: function () { openView('view-diario-classe'); }
      },
      {
        title: 'Monitoramento de Laboratórios',
        sub: 'Ver ocupação das salas em tempo real',
        icon: 'meeting_room',
        keywords: 'monitoramento salas ocupadas disponiveis laboratorios',
        run: function () { openView('view-monitoramento'); }
      },
      {
        title: 'Mural de Avisos',
        sub: 'Comunicados gerais e alertas de devolução',
        icon: 'campaign',
        keywords: 'avisos notificacoes mural comunicados alertas',
        run: function () { openView('view-notificacoes'); }
      },
      {
        title: 'Chat Institucional',
        sub: 'Conversar com coordenação e professores',
        icon: 'chat',
        keywords: 'chat mensagens conversar equipe coordenacao',
        run: function () { if (typeof window.abrirChatInstitucional === 'function') window.abrirChatInstitucional(); }
      },
      {
        title: 'Estoque Circular (Retalhos)',
        sub: 'Catálogo sustentável de retalhos e sobras',
        icon: 'recycling',
        keywords: 'retalhos estoque circular sustentabilidade tecido',
        run: function () { openView('view-aluno-retalhos'); }
      }
    ];

    if (role === 'Coordenação') {
      base.push(
        {
          title: 'Relatório Semanal & PDF',
          sub: 'Auditoria consolidada e exportação em folha A4',
          icon: 'assessment',
          keywords: 'relatorio semanal pdf auditoria imprimir exportar',
          run: function () { openView('view-relatorio-semanal'); }
        },
        {
          title: 'Setor de Compras',
          sub: 'Pedidos e integração com fornecedores',
          icon: 'shopping_bag',
          keywords: 'compras aquisicao pedidos shopee mercado livre amazon',
          run: function () { openView('view-aquisicao'); }
        },
        {
          title: 'Alunos & QR Codes',
          sub: 'Cadastro de estudantes e geração de crachás QR',
          icon: 'qr_code_2',
          keywords: 'alunos estudantes qr code cracha matricula',
          run: function () { openView('view-cadastro-alunos'); }
        },
        {
          title: 'Professores',
          sub: 'Cadastro e gestão de docentes',
          icon: 'person_add',
          keywords: 'professores docentes cadastro usuarios',
          run: function () { openView('view-cadastro-prof'); }
        }
      );
    }

    if (role === 'Aluno') {
      return [
        {
          title: 'Minha Bancada',
          sub: 'Check-in e conferência de ferramentas da aula',
          icon: 'precision_manufacturing',
          keywords: 'bancada checkin maquina ferramentas aula',
          run: function () { openView('view-aluno-bancada'); }
        },
        {
          title: 'Estoque Circular (Retalhos)',
          sub: 'Consultar retalhos disponíveis',
          icon: 'recycling',
          keywords: 'retalhos estoque circular tecido',
          run: function () { openView('view-aluno-retalhos'); }
        },
        {
          title: 'Ranking de Eficiência',
          sub: 'Pontuação e desempenho das bancadas',
          icon: 'emoji_events',
          keywords: 'ranking eficiencia pontos trofeu',
          run: function () { openView('view-aluno-ranking'); }
        },
        {
          title: 'Mural de Avisos',
          sub: 'Comunicados da escola e professores',
          icon: 'campaign',
          keywords: 'avisos mural comunicados',
          run: function () { openView('view-notificacoes'); }
        },
        {
          title: 'Chat Institucional',
          sub: 'Falar com professores e coordenação',
          icon: 'chat',
          keywords: 'chat mensagens',
          run: function () { if (typeof window.abrirChatInstitucional === 'function') window.abrirChatInstitucional(); }
        }
      ];
    }

    return base;
  }

  function renderSearchChips() {
    var chipsEl = document.getElementById('sv-search-chips');
    if (!chipsEl) return;
    var user = getCurrentUserSafe();
    var role = normalizeRole(user ? user.role : 'Professor');

    var filters = role === 'Aluno'
      ? [
          { id: 'todos', label: 'Tudo' },
          { id: 'acoes', label: 'Atalhos' },
          { id: 'materiais', label: 'Materiais' }
        ]
      : [
          { id: 'todos', label: 'Tudo' },
          { id: 'materiais', label: 'Materiais' },
          { id: 'salas', label: 'Salas' },
          { id: 'planos', label: 'Planos' },
          { id: 'boletins', label: 'Boletins' },
          { id: 'acoes', label: 'Ações' }
        ];

    chipsEl.innerHTML = filters.map(function (f) {
      var active = f.id === searchActiveFilter;
      return (
        '<button type="button" class="sv-search-chip' + (active ? ' active' : '') + '" ' +
          'onclick="window.SenaiVestAppShell.setSearchFilter(\'' + f.id + '\')">' +
          f.label +
        '</button>'
      );
    }).join('');
  }

  function runInstantSearch() {
    var input = document.getElementById('sv-app-search-input');
    var resultsEl = document.getElementById('sv-search-results');
    var clearBtn = document.getElementById('sv-app-search-clear');
    if (!resultsEl) return;

    var rawQuery = input ? input.value.trim() : '';
    var q = normalizeSearchText(rawQuery);
    if (clearBtn) clearBtn.style.display = rawQuery.length > 0 ? 'inline-flex' : 'none';

    var user = getCurrentUserSafe();
    var role = normalizeRole(user ? user.role : 'Professor');
    var mats = Array.isArray(window.mockMateriais)
      ? window.mockMateriais.filter(function (m) { return m && !m.isCardAlocadoTemporario; })
      : [];
    var salas = Array.isArray(window.mockSalas) ? window.mockSalas : [];
    var planos = Array.isArray(window.mockPlanos) ? window.mockPlanos : [];
    var processos = Array.isArray(window.mockProcessos) ? window.mockProcessos : [];
    var actions = getSearchableActions(role);

    // Estado inicial (campo vazio): mostrar sugestões úteis imediatamente
    if (!q) {
      var htmlEmpty = '';

      if (searchActiveFilter === 'materiais') {
        var lowStock = mats.slice().sort(function (a, b) {
          return (parseFloat(a.qtd) || 0) - (parseFloat(b.qtd) || 0);
        }).slice(0, 12);
        htmlEmpty += renderSearchSection('Materiais em Estoque (menor saldo primeiro)', lowStock.map(renderMaterialSearchCard).join(''));
      } else if (searchActiveFilter === 'salas') {
        htmlEmpty += renderSearchSection('Salas & Almoxarifados', salas.map(function (s) { return renderSalaSearchCard(s, mats); }).join(''));
      } else if (searchActiveFilter === 'planos') {
        htmlEmpty += renderSearchSection('Planos Recentes', planos.slice(0, 10).map(renderPlanoSearchCard).join('') || renderEmptySearchHint('Nenhum plano cadastrado ainda.'));
      } else if (searchActiveFilter === 'boletins') {
        htmlEmpty += renderSearchSection('Boletins Recentes', processos.slice(0, 10).map(renderBoletimSearchCard).join('') || renderEmptySearchHint('Nenhum boletim registrado ainda.'));
      } else {
        // Visão "Tudo" ou "Ações"
        var quickSug = ['Tesoura', 'Tecido', 'Linha', 'Agulha', 'Código de Barras', 'Boletim'];
        htmlEmpty +=
          '<div class="sv-search-section">' +
            '<div class="sv-search-section-title">Buscas rápidas</div>' +
            '<div class="sv-search-sug-row">' +
              quickSug.map(function (term) {
                return '<button type="button" class="sv-search-sug-pill" onclick="window.SenaiVestAppShell.fillSearch(\'' + escapeJsAttr(term) + '\')">' + escapeHtml(term) + '</button>';
              }).join('') +
            '</div>' +
          '</div>';

        if (searchActiveFilter === 'todos' && role !== 'Aluno' && mats.length > 0) {
          var criticos = mats.filter(function (m) { return (parseFloat(m.qtd) || 0) <= 5; }).slice(0, 4);
          if (criticos.length > 0) {
            htmlEmpty += renderSearchSection('Atenção: Estoque Baixo', criticos.map(renderMaterialSearchCard).join(''));
          }
        }

        htmlEmpty += renderSearchSection('Atalhos do Aplicativo', actions.slice(0, 6).map(function (a, idx) {
          return renderActionSearchCard(a, idx);
        }).join(''));
      }

      resultsEl.innerHTML = htmlEmpty;
      return;
    }

    var sectionsHtml = '';
    var totalFound = 0;

    // 1. Materiais
    if (searchActiveFilter === 'todos' || searchActiveFilter === 'materiais') {
      var matchedMats = mats.filter(function (m) {
        var hay = normalizeSearchText(
          (m.nome || '') + ' ' + (m.cod || '') + ' ' + (m.codigo || '') + ' ' +
          (m.codigoBarras || '') + ' ' + (m.almoxAtual || '') + ' ' +
          (m.salaOrigem || '') + ' ' + (m.local || '') + ' ' + (m.tipo || '')
        );
        return hay.indexOf(q) !== -1;
      }).slice(0, 20);

      if (matchedMats.length > 0) {
        totalFound += matchedMats.length;
        sectionsHtml += renderSearchSection('Materiais (' + matchedMats.length + ')', matchedMats.map(renderMaterialSearchCard).join(''));
      }
    }

    // 2. Salas
    if (role !== 'Aluno' && (searchActiveFilter === 'todos' || searchActiveFilter === 'salas')) {
      var matchedSalas = salas.filter(function (s) {
        return normalizeSearchText(s && s.nome).indexOf(q) !== -1;
      });
      if (matchedSalas.length > 0) {
        totalFound += matchedSalas.length;
        sectionsHtml += renderSearchSection('Salas (' + matchedSalas.length + ')', matchedSalas.map(function (s) {
          return renderSalaSearchCard(s, mats);
        }).join(''));
      }
    }

    // 3. Planos de Aula
    if (role !== 'Aluno' && (searchActiveFilter === 'todos' || searchActiveFilter === 'planos')) {
      var matchedPlanos = planos.filter(function (p) {
        var hay = normalizeSearchText(
          (p.id || '') + ' ' + (p.titulo || '') + ' ' + (p.tema || '') + ' ' +
          (p.disciplina || '') + ' ' + (p.professor || '') + ' ' +
          (p.local || '') + ' ' + (p.sala || '') + ' ' + (p.turma || '') + ' ' + (p.dia || '')
        );
        return hay.indexOf(q) !== -1;
      }).slice(0, 12);

      if (matchedPlanos.length > 0) {
        totalFound += matchedPlanos.length;
        sectionsHtml += renderSearchSection('Planos de Aula (' + matchedPlanos.length + ')', matchedPlanos.map(renderPlanoSearchCard).join(''));
      }
    }

    // 4. Boletins / Processos
    if (role !== 'Aluno' && (searchActiveFilter === 'todos' || searchActiveFilter === 'boletins')) {
      var matchedBoletins = processos.filter(function (b) {
        var hay = normalizeSearchText(
          (b.id || '') + ' ' + (b.protocolo || '') + ' ' + (b.categoria || '') + ' ' +
          (b.tipo || '') + ' ' + (b.material || '') + ' ' + (b.item || '') + ' ' +
          (b.descricao || '') + ' ' + (b.professor || '') + ' ' + (b.status || '')
        );
        return hay.indexOf(q) !== -1;
      }).slice(0, 10);

      if (matchedBoletins.length > 0) {
        totalFound += matchedBoletins.length;
        sectionsHtml += renderSearchSection('Boletins (' + matchedBoletins.length + ')', matchedBoletins.map(renderBoletimSearchCard).join(''));
      }
    }

    // 5. Ações & Módulos
    if (searchActiveFilter === 'todos' || searchActiveFilter === 'acoes') {
      var matchedActions = actions.filter(function (a) {
        var hay = normalizeSearchText(a.title + ' ' + a.sub + ' ' + a.keywords);
        return hay.indexOf(q) !== -1;
      });
      if (matchedActions.length > 0) {
        totalFound += matchedActions.length;
        sectionsHtml += renderSearchSection('Funções & Atalhos', matchedActions.map(function (a) {
          var originalIdx = actions.indexOf(a);
          return renderActionSearchCard(a, originalIdx);
        }).join(''));
      }
    }

    if (totalFound === 0) {
      resultsEl.innerHTML =
        '<div class="sv-search-empty">' +
          '<span class="material-icons-outlined">search_off</span>' +
          '<strong>Nenhum resultado para "' + escapeHtml(rawQuery) + '"</strong>' +
          '<p>Tente buscar pelo nome do material, código SKU/EAN, nome da sala ou tipo de ação (ex: "tesoura", "plano", "boletim").</p>' +
        '</div>';
      return;
    }

    resultsEl.innerHTML = sectionsHtml;
  }

  function renderSearchSection(title, itemsHtml) {
    return (
      '<div class="sv-search-section">' +
        '<div class="sv-search-section-title">' + escapeHtml(title) + '</div>' +
        '<div class="sv-search-card-list">' + itemsHtml + '</div>' +
      '</div>'
    );
  }

  function renderEmptySearchHint(msg) {
    return '<div class="sv-search-inline-empty">' + escapeHtml(msg) + '</div>';
  }

  function renderMaterialSearchCard(m) {
    var qtd = parseFloat(m.qtd) || 0;
    var sala = m.almoxAtual || m.salaOrigem || 'Almoxarifado';
    var local = m.local || 'Prateleira';
    var cod = m.cod || m.codigo || '';
    var ean = m.codigoBarras || '';
    var qtyClass = qtd <= 0 ? 'zero' : (qtd <= 5 ? 'low' : 'ok');

    return (
      '<div class="sv-sr-card">' +
        '<button type="button" class="sv-sr-main" onclick="window.SenaiVestAppShell.openMaterialFromSearch(\'' + escapeJsAttr(sala) + '\')">' +
          '<span class="sv-sr-icon" style="background:#eff6ff; color:#1d4ed8;"><span class="material-icons-outlined">inventory_2</span></span>' +
          '<div class="sv-sr-body">' +
            '<div class="sv-sr-title">' + escapeHtml(m.nome || 'Material') + '</div>' +
            '<div class="sv-sr-sub">' + escapeHtml(sala) + ' &bull; ' + escapeHtml(local) + (cod ? ' &bull; ' + escapeHtml(cod) : '') + '</div>' +
            (ean ? '<div class="sv-sr-code">EAN: ' + escapeHtml(ean) + '</div>' : '') +
          '</div>' +
          '<span class="sv-sr-qty ' + qtyClass + '">' + qtd + ' un.</span>' +
        '</button>' +
        (cod
          ? '<div class="sv-sr-foot">' +
              '<button type="button" class="sv-sr-mini-btn primary" onclick="window.SenaiVestAppShell.scanMaterialFromSearch(\'' + escapeJsAttr(cod) + '\')">' +
                '<span class="material-icons-outlined">qr_code_scanner</span> Bipar / Baixa' +
              '</button>' +
              '<button type="button" class="sv-sr-mini-btn" onclick="window.SenaiVestAppShell.openMaterialFromSearch(\'' + escapeJsAttr(sala) + '\')">' +
                '<span class="material-icons-outlined">meeting_room</span> Abrir Sala' +
              '</button>' +
            '</div>'
          : '') +
      '</div>'
    );
  }

  function renderSalaSearchCard(s, mats) {
    var matsDaSala = mats.filter(function (m) { return (m.almoxAtual || m.salaOrigem || '') === s.nome; });
    var totalUn = matsDaSala.reduce(function (acc, m) { return acc + (parseFloat(m.qtd) || 0); }, 0);
    return (
      '<div class="sv-sr-card">' +
        '<button type="button" class="sv-sr-main" onclick="window.SenaiVestAppShell.openMaterialFromSearch(\'' + escapeJsAttr(s.nome) + '\')">' +
          '<span class="sv-sr-icon" style="background:#ecfdf5; color:#047857;"><span class="material-icons-outlined">meeting_room</span></span>' +
          '<div class="sv-sr-body">' +
            '<div class="sv-sr-title">' + escapeHtml(s.nome) + '</div>' +
            '<div class="sv-sr-sub">' + matsDaSala.length + ' itens cadastrados &bull; ' + totalUn + ' unidades</div>' +
          '</div>' +
          '<span class="material-icons-outlined sv-sr-chevron">chevron_right</span>' +
        '</button>' +
      '</div>'
    );
  }

  function renderPlanoSearchCard(p) {
    var titulo = p.titulo || p.tema || p.disciplina || ('Plano ' + (p.id || ''));
    var sala = p.local || p.sala || 'Laboratório';
    var prof = p.professor || '';
    var dia = p.dia || p.data || '';
    var status = p.status || 'Agendado';
    var pid = p.id || '';

    return (
      '<div class="sv-sr-card">' +
        '<button type="button" class="sv-sr-main" onclick="window.SenaiVestAppShell.openPlanoFromSearch(\'' + escapeJsAttr(pid) + '\')">' +
          '<span class="sv-sr-icon" style="background:#eef2ff; color:#3730a3;"><span class="material-icons-outlined">menu_book</span></span>' +
          '<div class="sv-sr-body">' +
            '<div class="sv-sr-title">' + escapeHtml(titulo) + '</div>' +
            '<div class="sv-sr-sub">' + escapeHtml(sala) + (dia ? ' &bull; ' + escapeHtml(dia) : '') + (prof ? ' &bull; ' + escapeHtml(prof) : '') + '</div>' +
          '</div>' +
          '<span class="sv-sr-tag">' + escapeHtml(status) + '</span>' +
        '</button>' +
      '</div>'
    );
  }

  function renderBoletimSearchCard(b) {
    var titulo = b.categoria || b.tipo || 'Boletim de Ocorrência';
    var item = b.material || b.item || b.descricao || '';
    var status = b.status || 'Aberto';
    var id = b.id || b.protocolo || '';

    return (
      '<div class="sv-sr-card">' +
        '<button type="button" class="sv-sr-main" onclick="window.SenaiVestAppShell.openModuleFromSearch(\'view-processos\')">' +
          '<span class="sv-sr-icon" style="background:#fef2f2; color:#dc2626;"><span class="material-icons-outlined">receipt_long</span></span>' +
          '<div class="sv-sr-body">' +
            '<div class="sv-sr-title">' + escapeHtml(titulo) + (id ? ' #' + escapeHtml(id) : '') + '</div>' +
            '<div class="sv-sr-sub">' + escapeHtml(String(item).slice(0, 72)) + '</div>' +
          '</div>' +
          '<span class="sv-sr-tag">' + escapeHtml(status) + '</span>' +
        '</button>' +
      '</div>'
    );
  }

  function renderActionSearchCard(action, idx) {
    return (
      '<div class="sv-sr-card">' +
        '<button type="button" class="sv-sr-main" onclick="window.SenaiVestAppShell.runSearchAction(' + idx + ')">' +
          '<span class="sv-sr-icon" style="background:#f1f5f9; color:#0b2341;"><span class="material-icons-outlined">' + action.icon + '</span></span>' +
          '<div class="sv-sr-body">' +
            '<div class="sv-sr-title">' + escapeHtml(action.title) + '</div>' +
            '<div class="sv-sr-sub">' + escapeHtml(action.sub) + '</div>' +
          '</div>' +
          '<span class="material-icons-outlined sv-sr-chevron">chevron_right</span>' +
        '</button>' +
      '</div>'
    );
  }

  function openSearchSheet(initialFilter) {
    var sheet = document.getElementById('sv-search-sheet');
    if (!sheet) return;
    if (initialFilter) {
      searchActiveFilter = initialFilter;
    } else {
      searchActiveFilter = 'todos';
    }
    sheet.classList.add('open');
    sheet.setAttribute('aria-hidden', 'false');
    document.body.classList.add('sv-search-sheet-open');
    renderSearchChips();
    runInstantSearch();

    var input = document.getElementById('sv-app-search-input');
    if (input) {
      setTimeout(function () {
        try { input.focus(); } catch (e) {}
      }, 90);
    }
  }

  function closeSearchDrawer() {
    var sheet = document.getElementById('sv-search-sheet');
    if (sheet) {
      sheet.classList.remove('open');
      sheet.setAttribute('aria-hidden', 'true');
    }
    document.body.classList.remove('sv-search-sheet-open');

    var header = document.querySelector('.top-header');
    if (header) header.classList.remove('sv-search-open');
    var dropdown = document.getElementById('search-results-dropdown');
    if (dropdown) dropdown.style.display = 'none';
    ensureScrollUnlocked();
  }

  function toggleSearchDrawer() {
    var sheet = document.getElementById('sv-search-sheet');
    if (sheet) {
      if (sheet.classList.contains('open')) {
        closeSearchDrawer();
      } else {
        openSearchSheet();
      }
      return;
    }
  }

  /* ==========================================================================
     3. BOTTOM NAVIGATION, TOP BAR E HUB "MAIS"
     ========================================================================== */
  function renderBottomNav(role, activeViewId) {
    var container = document.getElementById('sv-app-bottom-nav');
    if (!container) return;

    var tabs = ROLE_BOTTOM_TABS[role] || ROLE_BOTTOM_TABS['Professor'];
    var activeTabId = isPrimaryTab(activeViewId, role)
      ? activeViewId
      : (activeViewId === 'view-sala-detalhe' ? 'view-salas' : 'view-app-hub');

    container.innerHTML = tabs.map(function (tab) {
      var isActive = tab.id === activeTabId;
      return (
        '<button type="button" class="sv-bottom-item' + (isActive ? ' active' : '') + '" ' +
          'data-view="' + tab.id + '" onclick="window.SenaiVestAppShell.goToTab(\'' + tab.id + '\')">' +
          '<span class="sv-bottom-icon-pill">' +
            '<span class="material-icons-outlined">' + tab.icon + '</span>' +
          '</span>' +
          '<span class="sv-bottom-label">' + tab.label + '</span>' +
        '</button>'
      );
    }).join('');
  }

  function getHubBlueprint(role) {
    if (role === 'Coordenação') {
      return {
        quick: [
          {
            title: 'Relatório Semanal',
            sub: 'PDF consolidado',
            icon: 'assessment',
            bg: '#eff6ff',
            color: '#1d4ed8',
            action: "window.SenaiVestAppShell.openModule('view-relatorio-semanal')"
          },
          {
            title: 'Alunos & QR',
            sub: 'Crachás e gestão',
            icon: 'qr_code_2',
            bg: '#fef3c7',
            color: '#b45309',
            action: "window.SenaiVestAppShell.openModule('view-cadastro-alunos')"
          }
        ],
        sections: [
          {
            title: 'Gestão & Controle',
            items: [
              { title: 'Relatório Semanal', sub: 'Indicadores, atrasos e exportação em PDF', icon: 'assessment', bg: '#eff6ff', color: '#1d4ed8', action: "window.SenaiVestAppShell.openModule('view-relatorio-semanal')" },
              { title: 'Boletins & Auditoria', sub: 'Avaliar, autenticar e alterar status', icon: 'fact_check', bg: '#fef2f2', color: '#dc2626', action: "window.SenaiVestAppShell.openModule('view-processos')" },
              { title: 'Monitoramento de Labs', sub: 'Status das salas e fluxo em tempo real', icon: 'meeting_room', bg: '#ecfdf5', color: '#047857', action: "window.SenaiVestAppShell.openModule('view-monitoramento')" },
              { title: 'Acompanhamento', sub: 'Histórico detalhado de turmas e empréstimos', icon: 'people', bg: '#f5f3ff', color: '#6d28d9', action: "window.SenaiVestAppShell.openModule('view-acompanhamento')" }
            ]
          },
          {
            title: 'Pessoas & Identificação',
            items: [
              { title: 'Professores', sub: 'Cadastro e controle de docentes', icon: 'person_add', bg: '#fff7ed', color: '#c2410c', action: "window.SenaiVestAppShell.openModule('view-cadastro-prof')" },
              { title: 'Alunos & QR Codes', sub: 'Matrículas, etiquetas e acessos rápidos', icon: 'qr_code_2', bg: '#fef3c7', color: '#b45309', action: "window.SenaiVestAppShell.openModule('view-cadastro-alunos')" }
            ]
          },
          {
            title: 'Comunicação & Alertas',
            items: [
              { title: 'Mural de Avisos', sub: 'Comunicados gerais e alertas de estoque', icon: 'campaign', bg: '#fef2f2', color: '#dc2626', action: "window.SenaiVestAppShell.openModule('view-notificacoes')" },
              { title: 'Chat Institucional', sub: 'Conversas diretas com professores e equipe', icon: 'chat', bg: '#e0f2fe', color: '#0369a1', action: "if(typeof abrirChatInstitucional==='function') abrirChatInstitucional();" }
            ]
          }
        ]
      };
    }

    if (role === 'Aluno') {
      return {
        quick: [
          {
            title: 'Chat',
            sub: 'Falar c/ equipe',
            icon: 'chat',
            bg: '#e0f2fe',
            color: '#0369a1',
            action: "if(typeof abrirChatInstitucional==='function') abrirChatInstitucional();"
          },
          {
            title: 'Meu Perfil',
            sub: 'Meus dados',
            icon: 'account_circle',
            bg: '#f5f3ff',
            color: '#6d28d9',
            action: "window.SenaiVestAppShell.openModule('view-perfil')"
          }
        ],
        sections: [
          {
            title: 'Minha Conta & Escola',
            items: [
              { title: 'Meu Perfil', sub: 'Dados cadastrais, matrícula e turma', icon: 'account_circle', bg: '#f5f3ff', color: '#6d28d9', action: "window.SenaiVestAppShell.openModule('view-perfil')" },
              { title: 'Chat Institucional', sub: 'Mensagens com professores e coordenação', icon: 'chat', bg: '#e0f2fe', color: '#0369a1', action: "if(typeof abrirChatInstitucional==='function') abrirChatInstitucional();" },
              { title: 'Nossa História', sub: 'Conheça o SENAI Vestuário Cândido Athayde', icon: 'history_edu', bg: '#fef3c7', color: '#b45309', action: "if(typeof openHistoriaModal==='function') openHistoriaModal(); else window.SenaiVestAppShell.openModule('view-historia');" }
            ]
          }
        ]
      };
    }

    // Professor (padrão)
    return {
      quick: [
        {
          title: 'Meus Boletins',
          sub: 'Ocorrências',
          icon: 'receipt_long',
          bg: '#fef2f2',
          color: '#dc2626',
          action: "window.SenaiVestAppShell.openModule('view-processos')"
        },
        {
          title: 'Leitor QR Code',
          sub: 'Câmera rápida',
          icon: 'qr_code_scanner',
          bg: '#eff6ff',
          color: '#1d4ed8',
          action: "window.SenaiVestAppShell.openModule('view-leitor-qr')"
        }
      ],
      sections: [
        {
          title: 'Operação em Laboratório',
          items: [
            { title: 'Monitoramento de Labs', sub: 'Ocupação das salas e movimentação de itens', icon: 'meeting_room', bg: '#ecfdf5', color: '#047857', action: "window.SenaiVestAppShell.openModule('view-monitoramento')" },
            { title: 'Biblioteca de Bancadas', sub: 'Registros certificados de diários e bancadas', icon: 'library_books', bg: '#e0f2fe', color: '#0284c7', action: "if(typeof window.abrirBibliotecaDiariosDireto==='function') window.abrirBibliotecaDiariosDireto();" },
            { title: 'Meus Boletins', sub: 'Registrar e acompanhar ocorrências', icon: 'receipt_long', bg: '#fef2f2', color: '#dc2626', action: "window.SenaiVestAppShell.openModule('view-processos')" },
            { title: 'Estoque Circular', sub: 'Retalhos e materiais sustentáveis', icon: 'recycling', bg: '#dcfce7', color: '#059669', action: "window.SenaiVestAppShell.openModule('view-aluno-retalhos')" },
            { title: 'Leitor QR Code', sub: 'Ler etiquetas de máquinas e materiais', icon: 'qr_code_scanner', bg: '#eff6ff', color: '#1d4ed8', action: "window.SenaiVestAppShell.openModule('view-leitor-qr')" },
            { title: 'Meus QR Codes', sub: 'Gerar e imprimir etiquetas', icon: 'qr_code_2', bg: '#fef3c7', color: '#b45309', action: "window.SenaiVestAppShell.openModule('view-gerar-qr')" }
          ]
        },
        {
          title: 'Comunicação & Alertas',
          items: [
            { title: 'Mural de Avisos', sub: 'Comunicados da coordenação e estoque', icon: 'campaign', bg: '#fff7ed', color: '#c2410c', action: "window.SenaiVestAppShell.openModule('view-notificacoes')" },
            { title: 'Chat Institucional', sub: 'Falar com a coordenação e outros docentes', icon: 'chat', bg: '#e0f2fe', color: '#0369a1', action: "if(typeof abrirChatInstitucional==='function') abrirChatInstitucional();" }
          ]
        }
      ]
    };
  }

  function renderAppHub() {
    var hub = document.getElementById('view-app-hub');
    if (!hub) return;

    var user = getCurrentUserSafe() || { nome: 'Usuário SenaiVest', role: 'Professor', id: '' };
    var role = normalizeRole(user.role);
    var initials = getInitials(user.nome);
    var blueprint = getHubBlueprint(role);

    var quickHtml = blueprint.quick.map(function (q) {
      return (
        '<button type="button" class="sv-hub-quick-card" onclick="' + q.action + '">' +
          '<span class="sv-hub-item-icon" style="background:' + q.bg + '; color:' + q.color + ';">' +
            '<span class="material-icons-outlined">' + q.icon + '</span>' +
          '</span>' +
          '<div class="sv-hub-item-text">' +
            '<div class="sv-hub-item-title">' + q.title + '</div>' +
            '<div class="sv-hub-item-sub">' + q.sub + '</div>' +
          '</div>' +
        '</button>'
      );
    }).join('');

    var sectionsHtml = blueprint.sections.map(function (sec) {
      var itemsHtml = sec.items.map(function (item) {
        return (
          '<button type="button" class="sv-hub-item" onclick="' + item.action + '">' +
            '<span class="sv-hub-item-icon" style="background:' + item.bg + '; color:' + item.color + ';">' +
              '<span class="material-icons-outlined">' + item.icon + '</span>' +
            '</span>' +
            '<div class="sv-hub-item-text">' +
              '<div class="sv-hub-item-title">' + item.title + '</div>' +
              '<div class="sv-hub-item-sub">' + item.sub + '</div>' +
            '</div>' +
            '<span class="material-icons-outlined sv-hub-item-chevron">chevron_right</span>' +
          '</button>'
        );
      }).join('');

      return (
        '<div class="sv-hub-section">' +
          '<div class="sv-hub-section-title">' + sec.title + '</div>' +
          '<div class="sv-hub-list">' + itemsHtml + '</div>' +
        '</div>'
      );
    }).join('');

    var systemSection =
      '<div class="sv-hub-section">' +
        '<div class="sv-hub-section-title">Aplicativo & Conta</div>' +
        '<div class="sv-hub-list">' +
          '<button type="button" class="sv-hub-item" onclick="if(typeof window.abrirModalFeedback===\'function\') window.abrirModalFeedback();">' +
            '<span class="sv-hub-item-icon" style="background:#ecfdf5; color:#059669;"><span class="material-icons-outlined">rate_review</span></span>' +
            '<div class="sv-hub-item-text"><div class="sv-hub-item-title">Enviar Feedback</div><div class="sv-hub-item-sub">Sugestões ou relatos direto para a equipe</div></div>' +
            '<span class="material-icons-outlined sv-hub-item-chevron">chevron_right</span>' +
          '</button>' +
          (role !== 'Aluno'
            ? '<button type="button" class="sv-hub-item" onclick="if(typeof openHistoriaModal===\'function\') openHistoriaModal(); else window.SenaiVestAppShell.openModule(\'view-historia\');">' +
                '<span class="sv-hub-item-icon" style="background:#fef3c7; color:#b45309;"><span class="material-icons-outlined">history_edu</span></span>' +
                '<div class="sv-hub-item-text"><div class="sv-hub-item-title">Nossa História</div><div class="sv-hub-item-sub">SENAI Vestuário Cândido Athayde</div></div>' +
                '<span class="material-icons-outlined sv-hub-item-chevron">chevron_right</span>' +
              '</button>'
            : '') +
          '<button type="button" class="sv-hub-item danger" onclick="if(typeof logout===\'function\') logout();">' +
            '<span class="sv-hub-item-icon" style="background:#fef2f2; color:#dc2626;"><span class="material-icons-outlined">logout</span></span>' +
            '<div class="sv-hub-item-text"><div class="sv-hub-item-title">Sair da Conta</div><div class="sv-hub-item-sub">Encerrar sessão neste aparelho</div></div>' +
            '<span class="material-icons-outlined sv-hub-item-chevron">chevron_right</span>' +
          '</button>' +
        '</div>' +
      '</div>';

    var fotoUrl = getUserPhotoUrlSafe(user);
    var avatarHtml = fotoUrl
      ? '<img src="' + escapeHtml(fotoUrl) + '" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:50%;display:block;">'
      : escapeHtml(initials);

    hub.innerHTML =
      '<div class="sv-hub-profile-card" onclick="window.SenaiVestAppShell.openModule(\'view-perfil\')">' +
        '<div class="sv-hub-profile-avatar" style="overflow:hidden;">' + avatarHtml + '</div>' +
        '<div class="sv-hub-profile-info">' +
          '<div class="sv-hub-profile-name">' + escapeHtml(user.nome || 'Usuário SenaiVest') + '</div>' +
          '<div class="sv-hub-profile-meta">' +
            '<span class="sv-hub-role-pill">' + escapeHtml(role) + '</span>' +
            (user.id ? '<span class="sv-hub-id-text">' + escapeHtml(user.id) + '</span>' : '') +
          '</div>' +
        '</div>' +
        '<span class="material-icons-outlined" style="color:#fde68a;">chevron_right</span>' +
      '</div>' +
      '<div class="sv-hub-quick-row">' + quickHtml + '</div>' +
      sectionsHtml +
      systemSection +
      '<div class="sv-hub-version-footer">SenaiVest App v6.4.0 • Gestão Laboratorial SENAI</div>';
  }

  function getUserPhotoUrlSafe(user) {
    if (user && user.foto && typeof user.foto === 'string' && user.foto.trim().length > 10) {
      return user.foto.trim();
    }
    if (typeof window.currentUser !== 'undefined' && window.currentUser && window.currentUser.foto && window.currentUser.foto.length > 10) {
      return window.currentUser.foto;
    }
    var sidebarImg = document.querySelector('#sidebar-avatar img, #profile-avatar img, #profile-avatar-img');
    if (sidebarImg && sidebarImg.src && sidebarImg.src.length > 10 && sidebarImg.style.display !== 'none') {
      return sidebarImg.src;
    }
    return '';
  }

  function updateTopBar(viewId, role) {
    var titleEl = document.getElementById('sv-topbar-title');
    var roleEl = document.getElementById('sv-topbar-role-label');
    var backBtn = document.getElementById('sv-topbar-back-btn');
    var brandBadge = document.getElementById('sv-topbar-brand-badge');
    var avatarBtn = document.getElementById('sv-topbar-avatar-btn');

    var user = getCurrentUserSafe();
    var showBack = !isPrimaryTab(viewId, role);

    if (titleEl) {
      if (viewId === 'view-sala-detalhe' && window.salaAbertaAtual) {
        titleEl.textContent = window.salaAbertaAtual;
      } else if (viewId === 'view-processos' && role === 'Coordenação') {
        titleEl.textContent = 'Boletins & Auditoria';
      } else {
        titleEl.textContent = VIEW_TITLES[viewId] || 'SenaiVest';
      }
    }
    if (roleEl) {
      roleEl.textContent = role || 'SenaiVest';
    }
    if (backBtn && brandBadge) {
      backBtn.style.display = showBack ? 'inline-flex' : 'none';
      brandBadge.style.display = showBack ? 'none' : 'inline-flex';
    }
    if (avatarBtn && user) {
      var fotoUrl = getUserPhotoUrlSafe(user);
      if (fotoUrl) {
        avatarBtn.innerHTML = '<img src="' + escapeHtml(fotoUrl) + '" alt="Perfil" style="width:100%;height:100%;object-fit:cover;border-radius:50%;display:block;">';
        avatarBtn.style.overflow = 'hidden';
      } else {
        avatarBtn.textContent = getInitials(user.nome);
      }
    }
  }

  function syncBadgesFromLegacyDom() {
    var legacyChatBadge = document.getElementById('chat-unread-badge');
    var appChatBadge = document.getElementById('sv-topbar-chat-badge');
    if (legacyChatBadge && appChatBadge) {
      var text = String(legacyChatBadge.textContent || '').trim();
      var visible = legacyChatBadge.style.display !== 'none' && text !== '' && text !== '0';
      appChatBadge.textContent = text;
      appChatBadge.style.display = visible ? 'inline-flex' : 'none';
    }

    var legacyFb = document.getElementById('firebase-status-badge');
    var dot = document.getElementById('sv-topbar-status-dot');
    if (legacyFb && dot) {
      dot.classList.remove('syncing', 'offline');
      if (legacyFb.classList.contains('offline') || legacyFb.classList.contains('error')) {
        dot.classList.add('offline');
      } else if (legacyFb.classList.contains('syncing')) {
        dot.classList.add('syncing');
      }
    }

    var appEl = document.getElementById('app-container');
    var isLoggedIn = !!(appEl && appEl.classList.contains('active'));
    document.body.classList.toggle('sv-logged-in', isLoggedIn);
  }

  function syncShellState(viewId) {
    var user = getCurrentUserSafe();
    if (!user) return;
    var role = normalizeRole(user.role);

    var resolvedView = viewId || currentViewId || getHomeViewForRole(role);
    if (resolvedView !== currentViewId) {
      if (currentViewId && !isPrimaryTab(resolvedView, role)) {
        navHistory.push(currentViewId);
        if (navHistory.length > 20) navHistory.shift();
      } else if (isPrimaryTab(resolvedView, role)) {
        navHistory = [];
      }
      currentViewId = resolvedView;
    }

    lastRenderedRole = role;
    updateTopBar(resolvedView, role);
    renderBottomNav(role, resolvedView);

    if (resolvedView === 'view-app-hub') {
      renderAppHub();
    } else if (resolvedView === 'view-dashboard-prof') {
      renderProfAppHome();
      setTimeout(applyMobileProfStockLimit, 60);
    } else if (resolvedView === 'view-dashboard-coord') {
      renderCoordAppHome();
    }

    syncBadgesFromLegacyDom();
    ensureScrollUnlocked();
  }

  function goBack() {
    var toolsSheet = document.getElementById('sv-tools-sheet');
    if (toolsSheet && toolsSheet.classList.contains('open')) {
      closeToolsSheet();
      return true;
    }

    var sheet = document.getElementById('sv-search-sheet');
    if (sheet && sheet.classList.contains('open')) {
      closeSearchDrawer();
      return true;
    }

    var user = getCurrentUserSafe();
    var role = normalizeRole(user ? user.role : 'Professor');
    var homeView = getHomeViewForRole(role);

    if (navHistory.length > 0) {
      var prev = navHistory.pop();
      currentViewId = prev;
      if (prev === 'view-app-hub') renderAppHub();
      if (typeof window.nav === 'function') {
        window.nav(prev);
      }
      return true;
    }

    if (currentViewId && !isPrimaryTab(currentViewId, role)) {
      var fallback = currentViewId === 'view-sala-detalhe' ? 'view-salas' : 'view-app-hub';
      openView(fallback);
      return true;
    }

    if (currentViewId && currentViewId !== homeView) {
      openView(homeView);
      return true;
    }

    return false;
  }

  function hookNavigationAndLifecycle() {
    if (typeof window.nav === 'function' && !window.nav._svShellWrapped) {
      var origNav = window.nav;
      var wrappedNav = function (viewId, element) {
        var resolved = viewId;
        if (resolved === 'view-boletins-novo') resolved = 'view-processos';
        if (resolved === 'view-checkin-bancada') resolved = 'view-diario-classe';
        if (resolved === 'view-avisos') resolved = 'view-notificacoes';

        if (resolved === 'view-app-hub') {
          document.querySelectorAll('.view').forEach(function (v) { v.classList.remove('active'); });
          var hubEl = document.getElementById('view-app-hub');
          if (hubEl) hubEl.classList.add('active');
          renderAppHub();
          syncShellState('view-app-hub');
          try { window.scrollTo({ top: 0, left: 0, behavior: 'auto' }); } catch (e) { window.scrollTo(0, 0); }
          return;
        }

        origNav(viewId, element);
        syncShellState(resolved);
      };
      wrappedNav._svShellWrapped = true;
      window.nav = wrappedNav;
    }

    // Reaplicar limite compacto na lista de estoque do professor após filtragem
    if (typeof window.filtrarEstoqueRapidoProfessor === 'function' && !window.filtrarEstoqueRapidoProfessor._svWrapped) {
      var origFiltrar = window.filtrarEstoqueRapidoProfessor;
      var wrappedFiltrar = function () {
        var res = origFiltrar.apply(this, arguments);
        setTimeout(function () {
          applyMobileProfStockLimit();
          renderProfAppHome();
        }, 30);
        return res;
      };
      wrappedFiltrar._svWrapped = true;
      window.filtrarEstoqueRapidoProfessor = wrappedFiltrar;
    }

    // Bind da busca instantânea nativa
    var appSearchInput = document.getElementById('sv-app-search-input');
    if (appSearchInput && !appSearchInput._svBound) {
      appSearchInput._svBound = true;
      appSearchInput.addEventListener('input', runInstantSearch);
      appSearchInput.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') closeSearchDrawer();
      });
    }

    var sidebarMenu = document.getElementById('sidebar-menu');
    var appContainer = document.getElementById('app-container');
    var chatBadge = document.getElementById('chat-unread-badge');
    var fbBadge = document.getElementById('firebase-status-badge');
    var profStockContainer = document.getElementById('prof-stock-items-container');

    if (typeof MutationObserver !== 'undefined') {
      if (sidebarMenu) {
        new MutationObserver(function () {
          var user = getCurrentUserSafe();
          if (!user) return;
          var role = normalizeRole(user.role);
          var activeView = getActiveViewEl();
          var activeId = activeView ? activeView.id : getHomeViewForRole(role);
          if (role !== lastRenderedRole || !currentViewId) {
            navHistory = [];
            currentViewId = activeId;
            renderAppHub();
          }
          syncShellState(activeId);
        }).observe(sidebarMenu, { childList: true, subtree: true });
      }

      if (appContainer) {
        new MutationObserver(function () {
          syncBadgesFromLegacyDom();
          syncNativeLoginVisibility();
          if (appContainer.classList.contains('active')) {
            var activeView = getActiveViewEl();
            syncShellState(activeView ? activeView.id : '');
          }
        }).observe(appContainer, { attributes: true, attributeFilter: ['class'] });
      }

      var loginScreenEl = document.getElementById('login-screen');
      if (loginScreenEl) {
        new MutationObserver(syncNativeLoginVisibility).observe(loginScreenEl, {
          attributes: true,
          attributeFilter: ['class']
        });
      }

      var cadastroScreenEl = document.getElementById('cadastro-screen');
      if (cadastroScreenEl) {
        new MutationObserver(syncNativeLoginVisibility).observe(cadastroScreenEl, {
          attributes: true,
          attributeFilter: ['class']
        });
      }

      var fbLoginBadge = document.getElementById('firebase-login-badge');
      if (fbLoginBadge) {
        new MutationObserver(syncNativeLoginVisibility).observe(fbLoginBadge, {
          attributes: true,
          childList: true,
          subtree: true,
          attributeFilter: ['class']
        });
      }

      if (chatBadge) {
        new MutationObserver(syncBadgesFromLegacyDom).observe(chatBadge, {
          attributes: true,
          childList: true,
          characterData: true,
          subtree: true
        });
      }

      if (fbBadge) {
        new MutationObserver(syncBadgesFromLegacyDom).observe(fbBadge, {
          attributes: true,
          attributeFilter: ['class']
        });
      }

      if (profStockContainer) {
        new MutationObserver(function () {
          applyMobileProfStockLimit();
          renderProfAppHome();
        }).observe(profStockContainer, { childList: true });
      }
    }

    // Atualizar contadores do Home quando dados do Firebase terminarem de carregar
    setTimeout(renderActiveHome, 800);
    setTimeout(renderActiveHome, 2200);
    setTimeout(ensureScrollUnlocked, 1500);
  }

  window.SenaiVestAppShell = {
    goToTab: function (viewId) {
      navHistory = [];
      openView(viewId);
    },
    openModule: function (viewId) {
      if (viewId === 'view-processos' && typeof window.switchBoletimTab === 'function') {
        window.switchBoletimTab('lista');
      }
      openView(viewId);
    },
    goBack: goBack,
    toggleSearch: toggleSearchDrawer,
    openSearch: openSearchSheet,
    closeSearch: closeSearchDrawer,
    openTools: openToolsSheet,
    closeTools: closeToolsSheet,
    clearSearch: function () {
      var input = document.getElementById('sv-app-search-input');
      if (input) {
        input.value = '';
        input.focus();
      }
      runInstantSearch();
    },
    fillSearch: function (term) {
      var input = document.getElementById('sv-app-search-input');
      if (input) {
        input.value = term;
        input.focus();
      }
      runInstantSearch();
    },
    setSearchFilter: function (filterId) {
      searchActiveFilter = filterId || 'todos';
      renderSearchChips();
      runInstantSearch();
    },
    openMaterialFromSearch: function (salaNome) {
      closeSearchDrawer();
      if (typeof window.abrirSala === 'function') {
        window.abrirSala(salaNome);
      }
      openView('view-sala-detalhe');
    },
    scanMaterialFromSearch: function (cod) {
      closeSearchDrawer();
      if (typeof window.abrirModalLeitorCodigoBarras === 'function') {
        window.abrirModalLeitorCodigoBarras(cod, 'saida_aula');
      }
    },
    openPlanoFromSearch: function (planoId) {
      closeSearchDrawer();
      openView('view-planos');
      if (planoId && typeof window.verDetalhesPlano === 'function') {
        setTimeout(function () {
          try { window.verDetalhesPlano(planoId); } catch (e) {}
        }, 120);
      }
    },
    openModuleFromSearch: function (viewId) {
      closeSearchDrawer();
      openView(viewId);
    },
    runSearchAction: function (idx) {
      var user = getCurrentUserSafe();
      var role = normalizeRole(user ? user.role : 'Professor');
      var actions = getSearchableActions(role);
      var act = actions[idx];
      closeSearchDrawer();
      if (act && typeof act.run === 'function') {
        setTimeout(act.run, 60);
      }
    },
    refreshHub: renderAppHub,
    refreshHome: renderActiveHome,
    handleBack: function () {
      return goBack();
    }
  };

  function init() {
    mountNativeLogin();
    ensureToolsSheetMounted();
    hookNavigationAndLifecycle();
    syncBadgesFromLegacyDom();
    syncNativeLoginVisibility();
    ensureScrollUnlocked();
    var appContainer = document.getElementById('app-container');
    if (appContainer && appContainer.classList.contains('active')) {
      var activeView = getActiveViewEl();
      syncShellState(activeView ? activeView.id : '');
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
