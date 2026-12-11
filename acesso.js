/* ===========================================================================
   TORRE DE CONTROLE - acesso ao dashboard (Firebase Auth + Firestore)
   - A pessoa cria o cadastro (e-mail e senha) e fica "aguardando aprovação".
   - Só o administrador (ADMIN_EMAIL) aprova, bloqueia ou remove acessos.
   - Os telões (tv*.html / telao*.html) NÃO usam este arquivo.
   =========================================================================== */
(function () {
  // ---- CONFIGURAÇÃO (preencher com os dados do projeto Firebase) ----------
  var FIREBASE_CONFIG = {
    apiKey: 'AIzaSyBqVN1CGyKN_-VxyzDaWnODxbSbmIbRa-Y',
    authDomain: 'dashfaturamentootd.firebaseapp.com',
    projectId: 'dashfaturamentootd',
    appId: '1:856578198762:web:ccb2530bdd7ec3c9375b93'
  };
  var ADMIN_EMAIL = 'contatojjcargo@gmail.com';
  var FB = 'https://www.gstatic.com/firebasejs/10.14.1/';
  // -------------------------------------------------------------------------

  document.documentElement.classList.add('torre-trava');
  var css = document.createElement('style');
  css.textContent =
    'html.torre-trava body>*:not(#torre-gate){display:none!important}' +
    '#torre-gate,#torre-adm{position:fixed;inset:0;z-index:99999;display:grid;place-items:center;background:#0b0a09;' +
    'font-family:-apple-system,"Segoe UI",Roboto,Arial,sans-serif;color:#F6F4F0;padding:16px;overflow:auto}' +
    '#torre-adm{background:rgba(11,10,9,.96)}' +
    '.tg-cx{width:100%;max-width:370px;background:#161412;border:1px solid #2a2622;border-radius:14px;padding:28px 24px}' +
    '#torre-adm .tg-cx{max-width:640px}' +
    '.tg-cx h1{font-size:18px;margin:0 0 4px;letter-spacing:.04em}' +
    '.tg-cx p{font-size:13px;color:#a8a29a;margin:0 0 18px;line-height:1.45}' +
    '.tg-cx input{width:100%;box-sizing:border-box;margin:0 0 10px;padding:11px 12px;border-radius:8px;' +
    'border:1px solid #3a342e;background:#0f0e0c;color:#F6F4F0;font-size:15px}' +
    '.tg-bt{width:100%;padding:11px;border:0;border-radius:8px;background:#F0800E;color:#111;font-weight:700;font-size:15px;cursor:pointer}' +
    '.tg-lk{display:block;width:100%;margin-top:14px;text-align:center;color:#F0800E;font-size:13px;cursor:pointer;background:none;border:0;font-weight:500}' +
    '.tg-msg{min-height:18px;font-size:13px;color:#ff7a6b;margin:2px 0 8px}' +
    '.tg-rod{margin-top:18px;text-align:center;font-size:11px;color:#6f6a63}' +
    '.tg-row{display:flex;gap:8px;align-items:center;justify-content:space-between;padding:10px 0;border-top:1px solid #2a2622;font-size:13px}' +
    '.tg-row b{display:block;font-size:14px}.tg-row small{color:#a8a29a}' +
    '.tg-st{font-size:11px;padding:2px 8px;border-radius:99px;margin-left:6px}' +
    '.tg-st.pendente{background:#4a3410;color:#ffc061}.tg-st.aprovado{background:#123a22;color:#5fe39a}.tg-st.bloqueado{background:#45161a;color:#ff7a6b}' +
    '.tg-mini{padding:6px 10px;border-radius:6px;border:0;font-weight:600;font-size:12px;cursor:pointer;margin-left:4px}' +
    '.tg-ok{background:#2fb36b;color:#06130b}.tg-no{background:#3a342e;color:#F6F4F0}' +
    '#torre-barra{position:fixed;left:10px;bottom:4px;z-index:9999;font:500 11px -apple-system,"Segoe UI",Roboto,Arial,sans-serif;color:#F6F4F0}' +
    '#torre-barra button{background:none;border:0;color:#F6F4F0;opacity:.55;font:inherit;cursor:pointer;padding:0 8px 0 0}' +
    '#torre-barra button.adm{opacity:.9;color:#F0800E}';
  document.head.appendChild(css);

  var auth, db, A, F;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function gate() {
    var g = document.getElementById('torre-gate');
    if (!g) { g = document.createElement('div'); g.id = 'torre-gate'; document.body.appendChild(g); }
    return g;
  }
  var ERROS = {
    'auth/invalid-credential': 'E-mail ou senha incorretos.',
    'auth/wrong-password': 'E-mail ou senha incorretos.',
    'auth/user-not-found': 'E-mail ou senha incorretos.',
    'auth/invalid-email': 'E-mail inválido.',
    'auth/email-already-in-use': 'Este e-mail já tem cadastro. Use "Entrar" ou "Esqueci a senha".',
    'auth/weak-password': 'A senha precisa de pelo menos 6 caracteres.',
    'auth/too-many-requests': 'Muitas tentativas. Espere um pouco e tente de novo.',
    'auth/network-request-failed': 'Sem conexão. Verifique a internet.'
  };
  function erro(e) { return ERROS[e && e.code] || ('Não foi possível concluir (' + ((e && e.code) || 'erro') + ').'); }

  function telaLogin(aviso, ok) {
    gate().innerHTML =
      '<div class="tg-cx"><h1>TORRE DE CONTROLE · OTD</h1><p>Acesso restrito. Entre com seu e-mail e senha.</p>' +
      '<form id="tg-f"><input id="tg-e" type="email" placeholder="E-mail" autocomplete="username">' +
      '<input id="tg-s" type="password" placeholder="Senha" autocomplete="current-password">' +
      '<div class="tg-msg" id="tg-m" style="' + (ok ? 'color:#5fe39a' : '') + '">' + (aviso || '') + '</div>' +
      '<button class="tg-bt" type="submit">Entrar</button></form>' +
      '<button class="tg-lk" id="tg-c">Não tenho cadastro · Criar</button>' +
      '<button class="tg-lk" id="tg-r">Esqueci a senha</button>' +
      '<div class="tg-rod">Desenvolvido por Jonas Oliveira</div></div>';
    document.getElementById('tg-c').onclick = telaCadastro;
    document.getElementById('tg-r').onclick = function () {
      var e = document.getElementById('tg-e').value.trim(), m = document.getElementById('tg-m');
      if (!e) { m.textContent = 'Digite seu e-mail acima e clique de novo.'; return; }
      A.sendPasswordResetEmail(auth, e).then(function () {
        m.style.color = '#5fe39a'; m.textContent = 'Enviamos um link para trocar a senha no seu e-mail.';
      }, function (x) { m.textContent = erro(x); });
    };
    document.getElementById('tg-f').onsubmit = function (ev) {
      ev.preventDefault();
      var e = document.getElementById('tg-e').value.trim(), s = document.getElementById('tg-s').value, m = document.getElementById('tg-m');
      m.style.color = ''; m.textContent = 'Entrando…';
      A.signInWithEmailAndPassword(auth, e, s).catch(function (x) { m.textContent = erro(x); });
    };
  }

  function telaCadastro() {
    gate().innerHTML =
      '<div class="tg-cx"><h1>CRIAR CADASTRO</h1><p>Depois de criar, seu acesso fica aguardando a aprovação do Jonas.</p>' +
      '<form id="tg-f"><input id="tg-n" placeholder="Seu nome">' +
      '<input id="tg-e" type="email" placeholder="E-mail" autocomplete="username">' +
      '<input id="tg-s" type="password" placeholder="Senha (mín. 6 caracteres)" autocomplete="new-password">' +
      '<input id="tg-s2" type="password" placeholder="Repita a senha" autocomplete="new-password">' +
      '<div class="tg-msg" id="tg-m"></div><button class="tg-bt" type="submit">Criar cadastro</button></form>' +
      '<button class="tg-lk" id="tg-v">Já tenho cadastro · Entrar</button></div>';
    document.getElementById('tg-v').onclick = function () { telaLogin(); };
    document.getElementById('tg-f').onsubmit = function (ev) {
      ev.preventDefault();
      var n = document.getElementById('tg-n').value.trim(), e = document.getElementById('tg-e').value.trim();
      var s = document.getElementById('tg-s').value, s2 = document.getElementById('tg-s2').value, m = document.getElementById('tg-m');
      if (!n) { m.textContent = 'Preencha seu nome.'; return; }
      if (s !== s2) { m.textContent = 'As senhas não conferem.'; return; }
      m.textContent = 'Criando…';
      A.createUserWithEmailAndPassword(auth, e, s).then(function (cr) {
        return F.setDoc(F.doc(db, 'usuarios', cr.user.uid), {
          nome: n, email: cr.user.email, status: 'pendente', criado: F.serverTimestamp()
        }).then(function () { return A.sendEmailVerification(cr.user).catch(function () {}); });
      }).catch(function (x) { m.textContent = erro(x); });
    };
  }

  function telaAguardando(user, status) {
    var bloq = status === 'bloqueado';
    gate().innerHTML =
      '<div class="tg-cx"><h1>' + (bloq ? 'ACESSO BLOQUEADO' : 'AGUARDANDO APROVAÇÃO') + '</h1>' +
      '<p>' + (bloq ? 'Seu acesso à Torre foi retirado. Fale com o Jonas.'
        : 'Seu cadastro (' + esc(user.email) + ') foi recebido. Assim que o Jonas aprovar, esta tela abre o dashboard sozinha.') + '</p>' +
      '<button class="tg-bt" id="tg-x">Sair</button><div class="tg-rod">Desenvolvido por Jonas Oliveira</div></div>';
    document.getElementById('tg-x').onclick = function () { A.signOut(auth); };
  }

  var liberado = false;
  function liberar(user, admin) {
    if (!liberado) {
      liberado = true;
      document.documentElement.classList.remove('torre-trava');
      var g = document.getElementById('torre-gate'); if (g) g.remove();
      window.dispatchEvent(new Event('resize'));
    }
    var b = document.getElementById('torre-barra');
    if (!b) { b = document.createElement('div'); b.id = 'torre-barra'; document.body.appendChild(b); }
    b.innerHTML = (admin ? '<button class="adm" id="tg-adm">Aprovar acessos</button>' : '') +
      '<button id="tg-sair">' + esc(user.email) + ' · Sair</button>';
    document.getElementById('tg-sair').onclick = function () { A.signOut(auth).then(function () { location.reload(); }); };
    if (admin) document.getElementById('tg-adm').onclick = painelAdmin;
  }

  var pararAdm = null;
  function painelAdmin() {
    var p = document.getElementById('torre-adm');
    if (!p) { p = document.createElement('div'); p.id = 'torre-adm'; document.body.appendChild(p); }
    p.innerHTML = '<div class="tg-cx"><h1>ACESSOS À TORRE</h1><p>Aprove ou bloqueie quem pediu acesso.</p><div id="tg-lista">Carregando…</div>' +
      '<button class="tg-lk" id="tg-fe">Fechar</button></div>';
    document.getElementById('tg-fe').onclick = function () { if (pararAdm) pararAdm(); p.remove(); };
    pararAdm = F.onSnapshot(F.collection(db, 'usuarios'), function (snap) {
      var L = []; snap.forEach(function (d) { L.push(Object.assign({ id: d.id }, d.data())); });
      var ordem = { pendente: 0, aprovado: 1, bloqueado: 2 };
      L.sort(function (a, b) { return (ordem[a.status] - ordem[b.status]) || String(a.nome).localeCompare(b.nome); });
      var el = document.getElementById('tg-lista'); if (!el) return;
      el.innerHTML = L.length ? L.map(function (u) {
        return '<div class="tg-row"><div><b>' + esc(u.nome) + '<span class="tg-st ' + esc(u.status) + '">' + esc(u.status) + '</span></b>' +
          '<small>' + esc(u.email) + '</small></div><div style="white-space:nowrap">' +
          (u.status !== 'aprovado' ? '<button class="tg-mini tg-ok" data-id="' + u.id + '" data-st="aprovado">Aprovar</button>' : '') +
          (u.status !== 'bloqueado' ? '<button class="tg-mini tg-no" data-id="' + u.id + '" data-st="bloqueado">Bloquear</button>' : '') +
          '</div></div>';
      }).join('') : '<p>Ninguém pediu acesso ainda.</p>';
      el.querySelectorAll('button[data-id]').forEach(function (bt) {
        bt.onclick = function () { F.updateDoc(F.doc(db, 'usuarios', bt.dataset.id), { status: bt.dataset.st }); };
      });
    }, function (e) { var el = document.getElementById('tg-lista'); if (el) el.textContent = 'Erro ao ler a lista: ' + e.code; });
  }

  var pararMeu = null;
  function aoMudarUsuario(user) {
    if (pararMeu) { pararMeu(); pararMeu = null; }
    if (!user) { if (liberado) location.reload(); else telaLogin(); return; }
    var admin = String(user.email || '').toLowerCase() === ADMIN_EMAIL.toLowerCase();
    if (admin && !user.emailVerified) {
      gate().innerHTML = '<div class="tg-cx"><h1>CONFIRME SEU E-MAIL</h1><p>Enviamos um link de confirmação para ' + esc(user.email) +
        '. Clique no link e depois recarregue esta página.</p><button class="tg-bt" id="tg-re">Reenviar link</button>' +
        '<button class="tg-lk" id="tg-x">Sair</button></div>';
      document.getElementById('tg-re').onclick = function () { A.sendEmailVerification(user).then(function () { document.getElementById('tg-re').textContent = 'Link reenviado'; }); };
      document.getElementById('tg-x').onclick = function () { A.signOut(auth); };
      return;
    }
    if (admin) { liberar(user, true); return; }
    pararMeu = F.onSnapshot(F.doc(db, 'usuarios', user.uid), function (d) {
      var st = d.exists() ? d.data().status : 'pendente';
      if (st === 'aprovado') liberar(user, false);
      else if (liberado) location.reload();
      else telaAguardando(user, st);
    }, function () { telaAguardando(user, 'pendente'); });
  }

  function iniciar() {
    gate().innerHTML = '<div class="tg-cx"><p>Carregando…</p></div>';
    Promise.all([
      import(FB + 'firebase-app.js'), import(FB + 'firebase-auth.js'), import(FB + 'firebase-firestore.js')
    ]).then(function (m) {
      var app = m[0].initializeApp(FIREBASE_CONFIG);
      A = m[1]; F = m[2];
      auth = A.getAuth(app); db = F.getFirestore(app);
      A.onAuthStateChanged(auth, aoMudarUsuario);
    }).catch(function () {
      gate().innerHTML = '<div class="tg-cx"><h1>SEM CONEXÃO</h1><p>Não foi possível carregar o login. Verifique a internet e recarregue a página.</p></div>';
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
