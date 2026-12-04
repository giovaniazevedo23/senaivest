/**
 * SenaiVest — Controlador do Shell App-First (Android APK + Mobile Web)
 * Sistematiza a navegação por perfil com Barra Inferior (Bottom Navigation),
 * App Bar contextual com botão Voltar real, busca retrátil e Hub "Mais" por categorias,
 * preservando 100% das funções, telas e sincronização Firebase do SenaiVest.
 */
(function () {
  'use strict';

  var VIEW_TITLES = {
    'view-dashboard-coord': 'Painel Principal',
    'view-dashboard-prof': 'Painel do Professor',
    'view-salas': 'Salas Virtuais',
    'view-sala-detalhe': 'Detalhes da Sala',
    'view-aquisicao': 'Setor de Compras',
    'view-planos': 'Planos de Aula',
    'view-diario-classe': 'Diário & Bancadas',
    'view-checkin-bancada': 'Check-in Bancadas',
    'view-relatorio-semanal': 'Relatório Semanal',
    'view-cadastro-prof': 'Professores',
    'view-cadastro-alunos': 'Alunos & QR Codes',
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
    'view-aluno-ranking': 'Ranking de Eficiência',
    'view-app-hub': 'Mais Módulos'
  };

  var ROLE_BOTTOM_TABS = {
    'Coordenação': [
      { id: 'view-dashboard-coord', label: 'Início', icon: 'dashboard' },
      { id: 'view-salas', label: 'Salas', icon: 'category' },
      { id: 'view-aquisicao', label: 'Compras', icon: 'shopping_bag' },
      { id: 'view-planos', label: 'Planos', icon: 'menu_book' },
      { id: 'view-app-hub', label: 'Mais', icon: 'grid_view' }
    ],
    'Professor': [
      { id: 'view-dashboard-prof', label: 'Início', icon: 'dashboard' },
      { id: 'view-salas', label: 'Salas', icon: 'category' },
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
    var parts = String(name || 'SV').trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'SV';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function openView(viewId) {
    closeSearchDrawer();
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
  }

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
            { title: 'Meus Boletins', sub: 'Registrar e acompanhar ocorrências', icon: 'receipt_long', bg: '#fef2f2', color: '#dc2626', action: "window.SenaiVestAppShell.openModule('view-processos')" },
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
          '<button type="button" class="sv-hub-item" onclick="if(typeof window.abrirModalNovidades===\'function\') window.abrirModalNovidades();">' +
            '<span class="sv-hub-item-icon" style="background:#eef2ff; color:#3730a3;"><span class="material-icons-outlined">auto_awesome</span></span>' +
            '<div class="sv-hub-item-text"><div class="sv-hub-item-title">Novidades 2026.2</div><div class="sv-hub-item-sub">Ver melhorias desta versão</div></div>' +
            '<span class="material-icons-outlined sv-hub-item-chevron">chevron_right</span>' +
          '</button>' +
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

    hub.innerHTML =
      '<div class="sv-hub-profile-card" onclick="window.SenaiVestAppShell.openModule(\'view-perfil\')">' +
        '<div class="sv-hub-profile-avatar">' + initials + '</div>' +
        '<div class="sv-hub-profile-info">' +
          '<div class="sv-hub-profile-name">' + (user.nome || 'Usuário SenaiVest') + '</div>' +
          '<div class="sv-hub-profile-meta">' +
            '<span class="sv-hub-role-pill">' + role + '</span>' +
            (user.id ? '<span class="sv-hub-id-text">' + user.id + '</span>' : '') +
          '</div>' +
        '</div>' +
        '<span class="material-icons-outlined" style="color:#fde68a;">chevron_right</span>' +
      '</div>' +
      '<div class="sv-hub-quick-row">' + quickHtml + '</div>' +
      sectionsHtml +
      systemSection +
      '<div class="sv-hub-version-footer">SenaiVest App v6.3.0 • Gestão Laboratorial SENAI</div>';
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
      titleEl.textContent = VIEW_TITLES[viewId] || 'SenaiVest';
    }
    if (roleEl) {
      roleEl.textContent = role || 'SenaiVest';
    }
    if (backBtn && brandBadge) {
      backBtn.style.display = showBack ? 'inline-flex' : 'none';
      brandBadge.style.display = showBack ? 'none' : 'inline-flex';
    }
    if (avatarBtn && user) {
      avatarBtn.textContent = getInitials(user.nome);
    }
  }

  function syncBadgesFromLegacyDom() {
    // 1. Espelhar contador de mensagens não lidas do Chat
    var legacyChatBadge = document.getElementById('chat-unread-badge');
    var appChatBadge = document.getElementById('sv-topbar-chat-badge');
    if (legacyChatBadge && appChatBadge) {
      var visible = legacyChatBadge.style.display !== 'none' && String(legacyChatBadge.textContent || '').trim() !== '' && String(legacyChatBadge.textContent || '').trim() !== '0';
      appChatBadge.textContent = legacyChatBadge.textContent;
      appChatBadge.style.display = visible ? 'inline-flex' : 'none';
    }

    // 2. Espelhar indicador de status do Firebase (Online / Sincronizando / Offline)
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

    // 3. Marcar classe no body quando estiver logado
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
    }
    syncBadgesFromLegacyDom();
  }

  function toggleSearchDrawer() {
    var header = document.querySelector('.top-header');
    if (!header) return;
    var opening = !header.classList.contains('sv-search-open');
    header.classList.toggle('sv-search-open', opening);
    if (opening) {
      var input = document.getElementById('search-input');
      if (input) {
        setTimeout(function () { input.focus(); }, 60);
      }
    }
  }

  function closeSearchDrawer() {
    var header = document.querySelector('.top-header');
    if (header) header.classList.remove('sv-search-open');
    var dropdown = document.getElementById('search-results-dropdown');
    if (dropdown) dropdown.style.display = 'none';
  }

  function goBack() {
    // 1. Se a busca retrátil estiver aberta, fechar primeiro
    var header = document.querySelector('.top-header');
    if (header && header.classList.contains('sv-search-open')) {
      closeSearchDrawer();
      return true;
    }

    var user = getCurrentUserSafe();
    var role = normalizeRole(user ? user.role : 'Professor');
    var homeView = getHomeViewForRole(role);

    // 2. Se houver histórico de sub-tela, voltar para a tela anterior
    if (navHistory.length > 0) {
      var prev = navHistory.pop();
      currentViewId = prev;
      if (prev === 'view-app-hub') renderAppHub();
      if (typeof window.nav === 'function') {
        window.nav(prev);
      }
      return true;
    }

    // 3. Se estiver em uma sub-tela secundária sem pilha, voltar para o Hub "Mais" ou Início
    if (currentViewId && !isPrimaryTab(currentViewId, role)) {
      var fallback = currentViewId === 'view-sala-detalhe' ? 'view-salas' : 'view-app-hub';
      openView(fallback);
      return true;
    }

    // 4. Se estiver em outra aba da Bottom Nav (não Início), voltar para Início
    if (currentViewId && currentViewId !== homeView) {
      openView(homeView);
      return true;
    }

    return false;
  }

  function hookNavigationAndLifecycle() {
    // Envolver window.nav para manter App Bar, Bottom Nav e histórico sempre sincronizados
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
          window.scrollTo({ top: 0, behavior: 'smooth' });
          return;
        }

        origNav(resolved, element);
        syncShellState(resolved);
      };
      wrappedNav._svShellWrapped = true;
      window.nav = wrappedNav;
    }

    // Observar mudanças no menu lateral / perfil após login para montar a Bottom Nav do perfil certo
    var sidebarMenu = document.getElementById('sidebar-menu');
    var appContainer = document.getElementById('app-container');
    var chatBadge = document.getElementById('chat-unread-badge');
    var fbBadge = document.getElementById('firebase-status-badge');

    if (typeof MutationObserver !== 'undefined') {
      if (sidebarMenu) {
        new MutationObserver(function () {
          var user = getCurrentUserSafe();
          if (!user) return;
          var role = normalizeRole(user.role);
          var activeView = document.querySelector('.content-views .view.active');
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
          if (appContainer.classList.contains('active')) {
            var activeView = document.querySelector('.content-views .view.active');
            syncShellState(activeView ? activeView.id : '');
          }
        }).observe(appContainer, { attributes: true, attributeFilter: ['class'] });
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
    }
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
    closeSearch: closeSearchDrawer,
    refreshHub: renderAppHub,
    handleBack: function () {
      return goBack();
    }
  };

  function init() {
    hookNavigationAndLifecycle();
    syncBadgesFromLegacyDom();
    // Se já houver sessão ativa ao carregar
    var appContainer = document.getElementById('app-container');
    if (appContainer && appContainer.classList.contains('active')) {
      var activeView = document.querySelector('.content-views .view.active');
      syncShellState(activeView ? activeView.id : '');
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
