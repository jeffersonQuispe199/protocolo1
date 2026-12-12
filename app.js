// Estado central del prototipo
const state = {
  config: {
    minRecharge: 1.00,
    baseFare: 5.00,
    returnFee: 4.00,
    claimMinutes: 30
  },
  vehicles: [
    { id: 'camioneta', name: 'Camioneta Carga', maxKg: 1000, ratePerKm: 1.20, active: true, color: '#38bdf8' },
    { id: 'camion_med', name: 'Camión Mediano', maxKg: 3500, ratePerKm: 2.20, active: true, color: '#22d3ee' },
    { id: 'camion_gran', name: 'Camión Grande', maxKg: 8000, ratePerKm: 3.60, active: true, color: '#10b981' },
    { id: 'pesado', name: 'Vehículo Pesado', maxKg: 25000, ratePerKm: 5.50, active: true, color: '#f59e0b' }
  ],
  selectedVehicleId: 'camion_med',
  driverType: 'socio', // 'socio' | 'externo'
  driverWallet: 0.00,
  progressPct: 45,
  orders: [
    { code: '#CG-101', vehicleId: 'camioneta', origin: 'Chillogallo', dest: 'La Magdalena', km: 9, amount: 15.80, driverType: 'socio', status: 'Entregado', dayIdx: 0 },
    { code: '#CG-102', vehicleId: 'camion_med', origin: 'Quitumbe', dest: 'Cumbayá', km: 22, amount: 53.40, driverType: 'externo', status: 'Entregado', dayIdx: 1 },
    { code: '#CG-103', vehicleId: 'camion_gran', origin: 'Calderón', dest: 'Guamaní', km: 31, amount: 116.60, driverType: 'socio', status: 'Entregado', dayIdx: 2 },
    { code: '#CG-104', vehicleId: 'camion_med', origin: 'Chillogallo', dest: 'Carcelén Industrial', km: 18, amount: 44.60, driverType: 'socio', status: 'En ruta', dayIdx: 3 }
  ],
  externalRechargesTotal: 2.50
};

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

function showToast(msg) {
  const box = $('#toast-box');
  box.textContent = msg;
  box.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => box.classList.remove('show'), 3200);
}

function getVehicleSvg(id) {
  const scales = { camioneta: 0.78, camion_med: 0.92, camion_gran: 1.05, pesado: 1.15 };
  const s = scales[id] || 1;
  return `
    <svg viewBox="0 0 140 70">
      <g transform="translate(70, 38) scale(${s}) translate(-70, -38)">
        <rect x="22" y="18" width="66" height="28" rx="4" fill="#1e293b" stroke="#38bdf8" stroke-width="2" />
        <path d="M90 24 H112 L120 34 V46 H90 Z" fill="#0ea5e9" />
        <circle cx="42" cy="49" r="7" fill="#0f172a" stroke="#f8fafc" stroke-width="2.5" />
        <circle cx="104" cy="49" r="7" fill="#0f172a" stroke="#f8fafc" stroke-width="2.5" />
      </g>
    </svg>`;
}

// Cambio de pestañas por rol
$$('.role-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    $$('.role-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    const target = btn.dataset.view;
    $$('.view-section').forEach((sec) => sec.classList.remove('active'));
    $(`#view-${target}`).classList.add('active');
    if (target === 'contable') renderAccounting();
    if (target === 'superadmin') renderSuperadmin();
    if (target === 'conductor') renderDriverView();
  });
});

function getSelectedVehicle() {
  return state.vehicles.find((v) => v.id === state.selectedVehicleId) || state.vehicles[0];
}

function computeQuote() {
  const v = getSelectedVehicle();
  const km = Math.max(0.5, parseFloat($('#distance-input').value) || 0);
  const weight = Math.max(0, parseFloat($('#cargo-weight-input').value) || 0);
  const kmCost = km * v.ratePerKm;
  const total = state.config.baseFare + kmCost;
  const exceedsWeight = weight > v.maxKg;
  return { v, km, weight, kmCost, total, exceedsWeight };
}

function renderVehicleSelector() {
  const container = $('#vehicle-selector');
  container.innerHTML = '';
  state.vehicles
    .filter((v) => v.active)
    .forEach((v) => {
      const card = document.createElement('div');
      card.className = `vehicle-card ${v.id === state.selectedVehicleId ? 'selected' : ''}`;
      card.innerHTML = `
        ${getVehicleSvg(v.id)}
        <div class="vehicle-name">${v.name}</div>
        <div class="vehicle-cap">Máx: ${v.maxKg.toLocaleString()} kg</div>
        <div class="vehicle-rate">$${v.ratePerKm.toFixed(2)} / km</div>
      `;
      card.addEventListener('click', () => {
        state.selectedVehicleId = v.id;
        renderVehicleSelector();
        renderQuote();
      });
      container.appendChild(card);
    });
}

function renderQuote() {
  const { v, km, weight, kmCost, total, exceedsWeight } = computeQuote();
  const origin = $('#origin-input').value.trim() || 'Origen';
  const dest = $('#dest-input').value.trim() || 'Destino';

  $('#quote-summary').innerHTML = `
    <div class="quote-line"><span>Vehículo elegido:</span><strong>${v.name} (máx. ${v.maxKg} kg)</strong></div>
    <div class="quote-line"><span>Distancia (${km} km × $${v.ratePerKm.toFixed(2)}):</span><span>$${kmCost.toFixed(2)}</span></div>
    <div class="quote-line"><span>Tarifa base mínima:</span><span>$${state.config.baseFare.toFixed(2)}</span></div>
    ${exceedsWeight ? `<div class="quote-line" style="color:#fb7185;"><span>⚠ Peso (${weight} kg) supera la capacidad recomendada de ${v.name}.</span></div>` : ''}
    <div class="quote-total"><span>Total estimado del flete:</span><span>$${total.toFixed(2)} USD</span></div>
  `;
  $('#map-route-label').textContent = `Ruta: ${origin} → ${dest}`;
}

function updateMapTruck() {
  const p = Math.min(100, Math.max(0, state.progressPct));
  $('#map-progress-label').textContent = `Progreso: ${p}%`;
  const t = p / 100;
  const x = (1 - t) * (1 - t) * 85 + 2 * (1 - t) * t * 300 + t * t * 515;
  const y = (1 - t) * (1 - t) * 250 + 2 * (1 - t) * t * 145 + t * t * 65;
  $('#client-truck-marker').setAttribute('transform', `translate(${x.toFixed(1)}, ${y.toFixed(1)})`);
}

function setActiveOrderStatus(newStatus) {
  const active = state.orders[state.orders.length - 1];
  active.status = newStatus;
  $('#client-shipment-status').textContent = newStatus;
  $('#driver-trip-state').textContent = newStatus;

  const badge = $('#client-shipment-status');
  badge.className = 'badge';
  if (newStatus.includes('Entregado') || newStatus.includes('recibido')) {
    badge.classList.add('badge-emerald');
    state.progressPct = 100;
    updateMapTruck();
  } else if (newStatus.includes('rechazado') || newStatus.includes('no ha llegado')) {
    badge.classList.add('badge-rose');
  } else {
    badge.classList.add('badge-amber');
  }
  showToast(`Estado del pedido ${active.code}: ${newStatus}`);
}

$('#btn-request-freight').addEventListener('click', () => {
  const { v, km, weight, total } = computeQuote();
  const nextNum = 100 + state.orders.length + 1;
  const newOrder = {
    code: `#CG-${nextNum}`,
    vehicleId: v.id,
    origin: $('#origin-input').value.trim() || 'Origen',
    dest: $('#dest-input').value.trim() || 'Destino',
    km,
    weight,
    amount: Number(total.toFixed(2)),
    driverType: state.driverType,
    status: 'En ruta',
    dayIdx: 4
  };
  state.orders.push(newOrder);
  state.progressPct = 15;
  updateMapTruck();
  $('#cliente-active-order-badge').textContent = `Pedido ${newOrder.code}`;
  $('#driver-order-code').textContent = newOrder.code;
  $('#driver-order-vehicle').textContent = `${v.name} (${weight} kg)`;
  $('#driver-order-dest').textContent = newOrder.dest;
  $('#driver-order-price').textContent = `$${newOrder.amount.toFixed(2)}`;
  setActiveOrderStatus('En ruta');
});

$('#btn-simulate-step').addEventListener('click', () => {
  state.progressPct = state.progressPct >= 100 ? 15 : Math.min(100, state.progressPct + 25);
  updateMapTruck();
  showToast(`Ubicación actualizada en mapa (${state.progressPct}%)`);
});

// Botones Cliente
$('#btn-client-confirm').addEventListener('click', () => setActiveOrderStatus('Pedido recibido conforme'));
$('#btn-client-not-arrived').addEventListener('click', () => setActiveOrderStatus('Pedido no ha llegado (Alerta)'));
$('#btn-client-rejected').addEventListener('click', () => setActiveOrderStatus('Pedido rechazado por cliente'));

// Conductor: Socio vs Externo + Recarga mínima
function canExternalOperate() {
  return state.driverType === 'socio' || state.driverWallet >= state.config.minRecharge;
}

function renderDriverView() {
  const isSocio = state.driverType === 'socio';
  const enabled = canExternalOperate();
  $('#driver-wallet-badge').textContent = isSocio
    ? 'Socio: Acceso Gratuito'
    : `Saldo Externo: $${state.driverWallet.toFixed(2)} (Mín. $${state.config.minRecharge.toFixed(2)})`;

  $('#driver-policy-text').innerHTML = isSocio
    ? 'Como <strong>Conductor Socio</strong> de la cooperativa, tu acceso es gratuito y puedes recibir fletes sin recarga.'
    : `Como <strong>Conductor Externo nuevo</strong>, necesitas al menos <strong>$${state.config.minRecharge.toFixed(2)} USD</strong> en tu billetera para operar.`;

  const pill = $('#driver-status-pill');
  pill.textContent = enabled ? 'Habilitado para operar' : `Bloqueado (Recarga mín. $${state.config.minRecharge.toFixed(2)})`;
  pill.className = `badge ${enabled ? 'badge-emerald' : 'badge-rose'}`;

  $('#btn-driver-delivered').disabled = !enabled;
  $('#btn-driver-rejected').disabled = !enabled;
}

$('#driver-type-select').addEventListener('change', (e) => {
  state.driverType = e.target.value;
  renderDriverView();
});

$('#btn-recharge-wallet').addEventListener('click', () => {
  const amt = parseFloat($('#recharge-amount').value) || 0;
  if (amt < state.config.minRecharge) {
    showToast(`La recarga mínima para conductores externos es $${state.config.minRecharge.toFixed(2)} USD.`);
    return;
  }
  state.driverWallet += amt;
  state.externalRechargesTotal += amt;
  renderDriverView();
  showToast(`Recarga de $${amt.toFixed(2)} USD acreditada.`);
});

$('#btn-driver-delivered').addEventListener('click', () => setActiveOrderStatus('Pedido dejado / Entregado'));
$('#btn-driver-rejected').addEventListener('click', () => setActiveOrderStatus('Pedido rechazado en destino'));

// Contabilidad y gráficos SVG
function renderAccounting() {
  const totalRevenue = state.orders.reduce((acc, o) => acc + o.amount, 0);
  const totalKm = state.orders.reduce((acc, o) => acc + o.km, 0);
  const completedCount = state.orders.filter((o) => o.status.includes('Entregado') || o.status.includes('recibido')).length;

  $('#accounting-kpis').innerHTML = `
    <div class="kpi-card">
      <div class="kpi-label">Ingresos por Fletes</div>
      <div class="kpi-value">$${totalRevenue.toFixed(2)}</div>
      <div class="kpi-sub">${state.orders.length} servicios registrados</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Kilómetros Recorridos</div>
      <div class="kpi-value">${totalKm.toFixed(1)} km</div>
      <div class="kpi-sub">Tarifa dinámica por km</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Recargas Externos</div>
      <div class="kpi-value">$${state.externalRechargesTotal.toFixed(2)}</div>
      <div class="kpi-sub">Mínimo $${state.config.minRecharge.toFixed(2)} USD</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Entregas Confirmadas</div>
      <div class="kpi-value">${completedCount} / ${state.orders.length}</div>
      <div class="kpi-sub">Control de incidencias activo</div>
    </div>
  `;

  const revSvg = $('#chart-revenue-svg');
  const byVeh = state.vehicles.map((v) => ({
    name: v.name.split(' ')[0],
    sum: state.orders.filter((o) => o.vehicleId === v.id).reduce((a, b) => a + b.amount, 0),
    color: v.color
  }));
  const maxRev = Math.max(20, ...byVeh.map((x) => x.sum));
  revSvg.innerHTML = byVeh
    .map((item, i) => {
      const barH = Math.max(8, (item.sum / maxRev) * 140);
      const x = 45 + i * 115;
      const y = 175 - barH;
      return `
        <rect x="${x}" y="${y}" width="65" height="${barH}" rx="6" fill="${item.color}" />
        <text x="${x + 32.5}" y="${y - 6}" fill="#f8fafc" font-size="11" text-anchor="middle">$${item.sum.toFixed(0)}</text>
        <text x="${x + 32.5}" y="198" fill="#94a3b8" font-size="11" text-anchor="middle">${item.name}</text>
      `;
    })
    .join('');

  const kmSvg = $('#chart-km-svg');
  const days = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie'];
  const kmByDay = days.map((_, idx) =>
    state.orders.filter((o) => o.dayIdx === idx).reduce((a, b) => a + b.km, 0) + (idx < 3 ? 12 : 0)
  );
  const maxKm = Math.max(10, ...kmByDay);
  const pts = kmByDay.map((val, idx) => {
    const x = 55 + idx * 95;
    const y = 170 - (val / maxKm) * 130;
    return { x, y, val, label: days[idx] };
  });
  const poly = pts.map((p) => `${p.x},${p.y}`).join(' ');
  kmSvg.innerHTML = `
    <polyline fill="none" stroke="#22d3ee" stroke-width="3.5" points="${poly}" />
    ${pts
      .map(
        (p) => `
      <circle cx="${p.x}" cy="${p.y}" r="5" fill="#38bdf8" />
      <text x="${p.x}" y="${p.y - 10}" fill="#f8fafc" font-size="11" text-anchor="middle">${p.val} km</text>
      <text x="${p.x}" y="198" fill="#94a3b8" font-size="11" text-anchor="middle">${p.label}</text>
    `
      )
      .join('')}
  `;

  $('#accounting-table-body').innerHTML = state.orders
    .map((o) => {
      const v = state.vehicles.find((x) => x.id === o.vehicleId);
      return `
        <tr>
          <td><strong>${o.code}</strong></td>
          <td>${v ? v.name : o.vehicleId}</td>
          <td>${o.origin} → ${o.dest}</td>
          <td>${o.km} km</td>
          <td><strong>$${o.amount.toFixed(2)}</strong></td>
          <td>${o.driverType === 'socio' ? 'Socio (Gratis)' : 'Externo'}</td>
          <td><span class="badge badge-blue">${o.status}</span></td>
        </tr>
      `;
    })
    .join('');
}

$('#btn-export-csv').addEventListener('click', () => {
  const rows = ['Codigo,Origen,Destino,Km,Monto,TipoConductor,Estado'];
  state.orders.forEach((o) => {
    rows.push(`${o.code},"${o.origin}","${o.dest}",${o.km},${o.amount.toFixed(2)},${o.driverType},"${o.status}"`);
  });
  const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'contabilidad_cargago.csv';
  a.click();
  URL.revokeObjectURL(url);
  showToast('CSV contable exportado.');
});

// Superadmin
function renderSuperadmin() {
  $('#param-min-recharge').value = state.config.minRecharge;
  $('#param-base-fare').value = state.config.baseFare;
  $('#param-return-fee').value = state.config.returnFee;
  $('#param-claim-minutes').value = state.config.claimMinutes;

  $('#superadmin-vehicles-body').innerHTML = state.vehicles
    .map(
      (v) => `
      <tr>
        <td><strong>${v.name}</strong></td>
        <td><input type="number" class="inline-num sa-maxkg" data-id="${v.id}" value="${v.maxKg}" min="100" step="100" /></td>
        <td><input type="number" class="inline-num sa-rate" data-id="${v.id}" value="${v.ratePerKm}" min="0.1" step="0.1" /></td>
        <td><input type="checkbox" class="sa-active" data-id="${v.id}" ${v.active ? 'checked' : ''} /> Activo</td>
      </tr>
    `
    )
    .join('');
}

$('#btn-save-superadmin').addEventListener('click', () => {
  state.config.minRecharge = Math.max(0, parseFloat($('#param-min-recharge').value) || 0);
  state.config.baseFare = Math.max(0, parseFloat($('#param-base-fare').value) || 0);
  state.config.returnFee = Math.max(0, parseFloat($('#param-return-fee').value) || 0);
  state.config.claimMinutes = Math.max(1, parseInt($('#param-claim-minutes').value, 10) || 15);

  $$('.sa-maxkg').forEach((inp) => {
    const v = state.vehicles.find((x) => x.id === inp.dataset.id);
    if (v) v.maxKg = Math.max(50, parseFloat(inp.value) || v.maxKg);
  });
  $$('.sa-rate').forEach((inp) => {
    const v = state.vehicles.find((x) => x.id === inp.dataset.id);
    if (v) v.ratePerKm = Math.max(0.05, parseFloat(inp.value) || v.ratePerKm);
  });
  $$('.sa-active').forEach((chk) => {
    const v = state.vehicles.find((x) => x.id === chk.dataset.id);
    if (v) v.active = chk.checked;
  });

  if (!state.vehicles.find((v) => v.id === state.selectedVehicleId && v.active)) {
    const firstActive = state.vehicles.find((v) => v.active);
    if (firstActive) state.selectedVehicleId = firstActive.id;
  }

  renderVehicleSelector();
  renderQuote();
  renderDriverView();
  showToast('Parámetros del Superadmin guardados y aplicados.');
});

// Inicialización
['#origin-input', '#dest-input', '#distance-input', '#cargo-weight-input'].forEach((sel) => {
  $(sel).addEventListener('input', renderQuote);
});

renderVehicleSelector();
renderQuote();
updateMapTruck();
renderDriverView();