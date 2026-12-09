(function () {
  'use strict';

  var TOKEN_KEY = 'logix_token';

  var loginSection = document.getElementById('login-section');
  var dataSection = document.getElementById('data-section');
  var loginForm = document.getElementById('login-form');
  var loginMsg = document.getElementById('login-msg');
  var dataMsg = document.getElementById('data-msg');
  var tbody = document.querySelector('#liq-table tbody');
  var healthEl = document.getElementById('health');

  function getToken() { return sessionStorage.getItem(TOKEN_KEY); }
  function setToken(t) { sessionStorage.setItem(TOKEN_KEY, t); }
  function clearToken() { sessionStorage.removeItem(TOKEN_KEY); }

  function show(el) { el.classList.remove('hidden'); }
  function hide(el) { el.classList.add('hidden'); }

  function clp(n) {
    return new Intl.NumberFormat('es-CL').format(n);
  }

  function renderRows(rows) {
    tbody.innerHTML = '';
    rows.forEach(function (l) {
      var tr = document.createElement('tr');
      var cells = [l.id, l.guia_despacho, l.transportista, l.cliente,
        l.origen + ' → ' + l.destino, clp(l.monto_clp), l.estado];
      cells.forEach(function (c, i) {
        var td = document.createElement('td');
        td.textContent = c;
        if (i === 6) td.className = 'estado ' + l.estado;
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
  }

  function loadLiquidaciones() {
    dataMsg.textContent = 'Cargando...';
    fetch('/api/v1/liquidaciones', {
      headers: { Authorization: 'Bearer ' + getToken() }
    })
      .then(function (r) {
        if (r.status === 401) { throw new Error('Sesión expirada'); }
        if (!r.ok) { throw new Error('Error ' + r.status); }
        return r.json();
      })
      .then(function (json) {
        renderRows(json.data);
        dataMsg.textContent = json.total + ' liquidaciones · servidas por ' + json.served_by;
      })
      .catch(function (err) {
        dataMsg.textContent = err.message;
        if (err.message === 'Sesión expirada') { logout(); }
      });
  }

  function logout() {
    clearToken();
    tbody.innerHTML = '';
    hide(dataSection);
    show(loginSection);
  }

  loginForm.addEventListener('submit', function (e) {
    e.preventDefault();
    loginMsg.textContent = 'Autenticando...';
    var body = {
      username: document.getElementById('username').value,
      password: document.getElementById('password').value
    };
    fetch('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, body: j }; }); })
      .then(function (res) {
        if (!res.ok) { throw new Error(res.body.error || 'Error de autenticación'); }
        setToken(res.body.token);
        loginMsg.textContent = '';
        loginForm.reset();
        hide(loginSection);
        show(dataSection);
        loadLiquidaciones();
      })
      .catch(function (err) { loginMsg.textContent = err.message; });
  });

  document.getElementById('btn-refresh').addEventListener('click', loadLiquidaciones);
  document.getElementById('btn-logout').addEventListener('click', logout);

  function pollHealth() {
    fetch('/health', { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (h) {
        healthEl.textContent = 'Estado del servicio: ' + h.status +
          ' · zona ' + h.az + ' · instancia ' + h.instance + ' · v' + h.version;
      })
      .catch(function () {
        healthEl.textContent = 'Estado del servicio: no disponible';
      });
  }

  if (getToken()) {
    hide(loginSection);
    show(dataSection);
    loadLiquidaciones();
  }
  pollHealth();
  setInterval(pollHealth, 10000);
})();
