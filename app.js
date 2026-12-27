/* =========================================================
   Notas de panadería – aplicación sencilla para hacer notas
   de venta con IVA distinto en cada producto (4 %, 10 %…).
   Todo se guarda en este equipo (localStorage).
   ========================================================= */
'use strict';

// OJO: distinta de la app de presupuestos (están en la misma dirección web)
const CLAVE_DATOS = 'panaderia-notas-datos-v1';

const UNIDADES = [
  { v: 'ud', t: 'unidades' },
  { v: 'kg', t: 'kilos' },
  { v: 'doc.', t: 'docenas' },
  { v: 'caja', t: 'cajas' },
  { v: 'bandeja', t: 'bandejas' },
  { v: 'bolsa', t: 'bolsas' },
  { v: 'P.A.', t: 'precio cerrado' },
];

// Tipos de IVA que se pueden elegir en cada producto (y "Otro…")
const IVAS = [4, 10, 21, 0];
const IVA_POR_DEFECTO = 4;

// Textos de la nota
const TIPOS = {
  nota: {
    nombre: 'Nota', el: 'la nota', este: 'esta nota', nuevo: 'Nota nueva',
    titulo: 'NOTA', prefijo: '', datos: 'Datos de la nota', trabajos: 'Productos',
    observaciones: 'OBSERVACIONES', firmaCliente: 'Recibí conforme (cliente)',
    notasEj: 'Ej.: Pago por transferencia a la cuenta ES00 0000 0000 0000 0000 0000.',
  },
};

function tipoDe() { return TIPOS.nota; }

function textoIva(n) { return formatoNumero(Number(n) || 0, 2).replace(/,00$/, '').replace(/(,\d)0$/, '$1') + ' %'; }

const $ = (id) => document.getElementById(id);

/* ---------------- Datos ---------------- */

let datos = cargarDatos();
let actual = null;          // presupuesto que se está editando
let temporizadorGuardar = null;

function cargarDatos() {
  try {
    const d = JSON.parse(localStorage.getItem(CLAVE_DATOS));
    if (d && Array.isArray(d.presupuestos)) {
      d.empresa = Object.assign(empresaVacia(), d.empresa || {});
      if (!Array.isArray(d.productos)) d.productos = [];
      if (!Array.isArray(d.clientes)) d.clientes = [];
      for (const p of d.presupuestos) recordarDeNota(p, d);
      return d;
    }
  } catch (e) { /* datos dañados o inexistentes */ }
  return { empresa: empresaVacia(), presupuestos: [], productos: [], clientes: [] };
}

/* ---------------- Productos y clientes guardados ---------------- */

// Guarda en la lista los productos y el cliente de una nota (para no volver a escribirlos)
function recordarDeNota(p, d = datos) {
  if (!p) return;
  const ahora = p.modificado || Date.now();
  for (const x of p.partidas || []) {
    const desc = (x.desc || '').trim();
    if (!desc) continue;
    const clave = desc.toLowerCase();
    let prod = d.productos.find((y) => y.desc.toLowerCase() === clave);
    if (!prod) { prod = { desc, unidad: x.unidad, precio: '', iva: x.iva, usado: 0 }; d.productos.push(prod); }
    if (ahora >= (prod.usado || 0)) {
      prod.unidad = x.unidad || prod.unidad;
      if (String(x.precio || '').trim()) prod.precio = x.precio;
      if (x.iva !== undefined && x.iva !== '') prod.iva = x.iva;
      prod.usado = ahora;
    }
  }
  const c = p.cliente || {};
  const nombre = (c.nombre || '').trim();
  if (nombre) {
    const clave = nombre.toLowerCase();
    let cli = d.clientes.find((y) => y.nombre.toLowerCase() === clave);
    if (!cli) { cli = { nombre, usado: 0 }; d.clientes.push(cli); }
    if (ahora >= (cli.usado || 0)) {
      for (const k of ['telefono', 'nif', 'direccion', 'obra']) if ((c[k] || '').trim()) cli[k] = c[k].trim();
      cli.nombre = nombre;
      cli.usado = ahora;
    }
  }
}

function empresaVacia() {
  return { nombre: '', responsable: '', nif: '', telefono: '', direccion: '', poblacion: '', email: '', notasNota: '', logo: '', corrector: true };
}

function guardarDatos() {
  try {
    localStorage.setItem(CLAVE_DATOS, JSON.stringify(datos));
    return true;
  } catch (e) {
    preguntar('⚠️ No se ha podido guardar. Puede que el ordenador no tenga espacio.\nGuardad una copia de seguridad cuanto antes.', [{ texto: 'Entendido', clase: 'btn-azul' }]);
    return false;
  }
}

function nuevoId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function hoyISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Notas: 2026-001, 2026-002…
function siguienteNumero(fechaISO) {
  const anio = (fechaISO || hoyISO()).slice(0, 4);
  let max = 0;
  const patron = new RegExp('^' + anio + '-(\\d+)$');
  for (const p of datos.presupuestos) {
    const m = String(p.numero || '').trim().match(patron);
    if (m) max = Math.max(max, parseInt(m[1], 10));
  }
  return `${anio}-${String(max + 1).padStart(3, '0')}`;
}

// Un producto nuevo copia el IVA del producto anterior (o 4 % si es el primero)
function partidaVacia(iva) {
  return { desc: '', cant: '', unidad: 'ud', precio: '', iva: iva ?? IVA_POR_DEFECTO };
}

function ivaDe(partida) {
  const n = Number(partida.iva);
  return isFinite(n) && partida.iva !== '' && partida.iva !== null && partida.iva !== undefined ? n : IVA_POR_DEFECTO;
}

function ivaDelUltimo() {
  const ultima = actual && actual.partidas[actual.partidas.length - 1];
  return ultima ? ivaDe(ultima) : IVA_POR_DEFECTO;
}

/* ---------------- Mayúsculas automáticas ---------------- */

// Primera letra en mayúscula (al principio del texto y de cada línea)
function mayusculaInicial(s) {
  return String(s).replace(/(^|\n)(\s*)(\p{Ll})/gu, (m, salto, esp, letra) => salto + esp + letra.toUpperCase());
}

// Nombres y apellidos: "juan garcía de la fuente" → "Juan García de la Fuente"
const PARTICULAS = ['de', 'del', 'la', 'las', 'los', 'y'];
function nombrePropio(s, cursor) {
  return String(s).replace(/\p{L}+/gu, (palabra, pos) => {
    const minus = palabra.toLowerCase();
    if (pos > 0) {
      if (PARTICULAS.includes(minus)) return palabra;
      // si se está escribiendo la palabra y podría ser "de", "la"… se espera a que termine
      const escribiendo = cursor === pos + palabra.length;
      if (escribiendo && PARTICULAS.some((x) => x.startsWith(minus))) return palabra;
    }
    return palabra[0].toUpperCase() + palabra.slice(1);
  });
}

function activarMayusculas(el, modo) {
  const aplicar = (cursor) => {
    const nuevo = modo === 'nombre' ? nombrePropio(el.value, cursor) : mayusculaInicial(el.value);
    if (nuevo === el.value || nuevo.length !== el.value.length) return;
    const a = el.selectionStart, b = el.selectionEnd;
    el.value = nuevo;
    try { el.setSelectionRange(a, b); } catch (e) { /* algunos campos no lo admiten */ }
    el.dispatchEvent(new Event('input', { bubbles: true }));
  };
  el.addEventListener('input', (e) => { if (e.isTrusted) aplicar(el.selectionStart); });
  el.addEventListener('blur', () => aplicar(-1));
}

/* ---------------- Números y fechas ---------------- */

// Acepta "12,5", "12.5", "1.234,50"...
function leerNumero(texto) {
  if (texto === null || texto === undefined) return NaN;
  let s = String(texto).trim().replace(/\s|€/g, '');
  if (s === '') return NaN;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if ((s.match(/\./g) || []).length > 1) s = s.replace(/\./g, '');
  const n = Number(s);
  return isFinite(n) ? n : NaN;
}

function redondear(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }

function formatoNumero(n, decimales) {
  const negativo = n < 0;
  const partes = Math.abs(n).toFixed(decimales).split('.');
  partes[0] = partes[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (negativo ? '-' : '') + partes.join(',');
}

function euros(n) { return formatoNumero(n || 0, 2) + ' €'; }

function formatoCantidad(n) {
  const s = formatoNumero(n, 2);
  return s.replace(/,00$/, '').replace(/(,\d)0$/, '$1');
}

function fechaLegible(iso) {
  if (!iso) return '';
  const [a, m, d] = iso.split('-');
  return `${d}/${m}/${a}`;
}

function sumarDias(iso, dias) {
  const [a, m, d] = iso.split('-').map(Number);
  const f = new Date(a, m - 1, d + dias);
  return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`;
}

/* ---------------- Cálculos ---------------- */

function cantidadDe(partida) {
  const c = leerNumero(partida.cant);
  return isNaN(c) ? 1 : c;   // si no se pone cantidad, cuenta como 1
}

function importeDe(partida) {
  const precio = leerNumero(partida.precio);
  if (isNaN(precio)) return 0;
  return redondear(cantidadDe(partida) * precio);
}

function partidaTieneContenido(partida) {
  return partida.desc.trim() !== '' || !isNaN(leerNumero(partida.precio));
}

// Los precios se escriben CON el IVA ya incluido (lo que paga el cliente).
// Aquí se "desglosa": de 1 € al 4 % salen 0,96 € de base + 0,04 € de IVA.
// Resultado: [{ tipo: 4, base, cuota }, { tipo: 10, … }] y los totales.
function calcularTotales(p) {
  const grupos = new Map();
  for (const x of p.partidas) {
    if (!partidaTieneContenido(x)) continue;
    const t = ivaDe(x);
    grupos.set(t, redondear((grupos.get(t) || 0) + importeDe(x)));
  }
  const desglose = [...grupos.entries()].sort((a, b) => a[0] - b[0])
    .map(([tipo, conIva]) => {
      const base = redondear(conIva / (1 + tipo / 100));
      return { tipo, base, cuota: redondear(conIva - base) };
    });
  const base = redondear(desglose.reduce((s, g) => s + g.base, 0));
  const iva = redondear(desglose.reduce((s, g) => s + g.cuota, 0));
  return { base, iva, total: redondear(base + iva), desglose };
}

/* ---------------- Navegación entre pantallas ---------------- */

function mostrar(nombre) {
  for (const id of ['pantalla-inicio', 'pantalla-editor', 'pantalla-empresa']) {
    $(id).hidden = id !== 'pantalla-' + nombre;
  }
  window.scrollTo(0, 0);
}

function irA(nombre) {
  if (nombre !== 'inicio') history.pushState({ pantalla: nombre }, '');
  mostrar(nombre);
}

window.addEventListener('popstate', () => {
  // botón "atrás" del navegador: siempre vuelve al inicio
  salirDelEditor(false);
  mostrar('inicio');
  pintarLista();
});

/* ---------------- Pantalla de inicio ---------------- */

function pintarLista() {
  const filtro = $('buscar').value.trim().toLowerCase();
  const lista = $('lista');
  lista.innerHTML = '';

  const ordenados = [...datos.presupuestos].sort((a, b) => (b.modificado || 0) - (a.modificado || 0));
  const visibles = ordenados.filter((p) => {
    if (!filtro) return true;
    const texto = [p.numero, p.cliente.nombre, p.cliente.direccion, p.cliente.obra, p.cliente.telefono,
      ...p.partidas.map((x) => x.desc)].join(' ').toLowerCase();
    return texto.includes(filtro);
  });

  if (datos.presupuestos.length === 0) {
    lista.innerHTML = '<div class="vacio">Todavía no hay ninguna nota.<br>Pulsa el botón verde para hacer la primera.</div>';
    return;
  }
  if (visibles.length === 0) {
    lista.innerHTML = '<div class="vacio">No se ha encontrado ninguna nota con esa búsqueda.</div>';
    return;
  }

  for (const p of visibles) {
    const div = document.createElement('div');
    div.className = 'item';
    div.tabIndex = 0;
    const lugar = p.cliente.obra || p.cliente.direccion || '';
    div.innerHTML = `
      <div class="item-info">
        <div class="item-cliente"></div>
        <div class="item-detalle"></div>
      </div>
      <div class="item-total"></div>
      <button class="btn btn-azul">Abrir</button>`;
    div.querySelector('.item-cliente').textContent = p.cliente.nombre || '(Sin nombre de cliente)';
    div.querySelector('.item-detalle').textContent = `Nº ${p.numero} · ${fechaLegible(p.fecha)}${lugar ? ' · ' + lugar : ''}`;
    div.querySelector('.item-total').textContent = euros(calcularTotales(p).total);
    const abrir = () => abrirPresupuesto(p.id);
    div.addEventListener('click', abrir);
    div.addEventListener('keydown', (e) => { if (e.key === 'Enter') abrir(); });
    lista.appendChild(div);
  }
}

$('buscar').addEventListener('input', pintarLista);

$('btn-nuevo').addEventListener('click', () => crearDocumento());

function crearDocumento() {
  const fecha = hoyISO();
  const p = {
    id: nuevoId(),
    tipo: 'nota',
    numero: siguienteNumero(fecha),
    fecha,
    cliente: { nombre: '', telefono: '', nif: '', direccion: '', obra: '' },
    partidas: [partidaVacia()],
    notas: '',
    creado: Date.now(),
    modificado: Date.now(),
  };
  datos.presupuestos.push(p);
  guardarDatos();
  abrirPresupuesto(p.id, true);
}

/* ---------------- Editor ---------------- */

const camposEditor = {
  'p-numero': (p) => [p, 'numero'],
  'p-fecha': (p) => [p, 'fecha'],
  'c-nombre': (p) => [p.cliente, 'nombre'],
  'c-telefono': (p) => [p.cliente, 'telefono'],
  'c-nif': (p) => [p.cliente, 'nif'],
  'c-direccion': (p) => [p.cliente, 'direccion'],
  'c-obra': (p) => [p.cliente, 'obra'],
  'p-notas': (p) => [p, 'notas'],
};

for (const id of Object.keys(camposEditor)) {
  const evento = $(id).tagName === 'SELECT' || $(id).type === 'date' ? 'change' : 'input';
  $(id).addEventListener(evento, () => {
    if (!actual) return;
    const [obj, clave] = camposEditor[id](actual);
    obj[clave] = $(id).value;
    if (clave === 'nombre' || clave === 'numero') pintarTitulo();
    cambiosPendientes();
  });
}

function abrirPresupuesto(id, esNuevo) {
  actual = datos.presupuestos.find((p) => p.id === id);
  if (!actual) return;
  if (!actual.partidas.length) actual.partidas.push(partidaVacia());
  for (const x of actual.partidas) x.iva = ivaDe(x);
  for (const idCampo of Object.keys(camposEditor)) {
    const [obj, clave] = camposEditor[idCampo](actual);
    $(idCampo).value = obj[clave] ?? '';
  }
  pintarTextosTipo();
  pintarTitulo();
  pintarPartidas();
  recalcular();
  $('estado-guardado').textContent = '✓ Guardado';
  irA('editor');
  if (esNuevo) setTimeout(() => $('c-nombre').focus(), 50);
}

function pintarTitulo() {
  const t = tipoDe(actual);
  $('titulo-editor').textContent = actual.cliente.nombre ? `${t.nombre} de ${actual.cliente.nombre}` : t.nuevo;
  pintarResumen();
}

function pintarTextosTipo() {
  // en esta app solo hay notas; aquí se prepara la lista de clientes guardados
  $('lista-clientes').innerHTML = '';
  for (const c of clientesOrdenados()) {
    const o = document.createElement('option');
    o.value = c.nombre;
    $('lista-clientes').appendChild(o);
  }
  $('btn-clientes').hidden = datos.clientes.length === 0;
}

function clientesOrdenados() {
  return [...datos.clientes].sort((a, b) => (b.usado || 0) - (a.usado || 0));
}

// Pone los datos de un cliente guardado en la nota
function ponerCliente(cli) {
  for (const k of ['nombre', 'telefono', 'nif', 'direccion', 'obra']) {
    actual.cliente[k] = cli[k] || '';
    $('c-' + k).value = actual.cliente[k];
  }
  pintarTitulo();
  cambiosPendientes();
}

function elegirCliente() {
  return new Promise((resolver) => {
    const cerrar = abrirDialogo('Elige el cliente:', resolver);
    $('dialogo-fondo').querySelector('.dialogo').classList.add('dialogo-grande');
    const buscar = document.createElement('input');
    buscar.type = 'search';
    buscar.className = 'dialogo-buscar';
    buscar.placeholder = '🔍 Escribe para buscar el cliente…';
    $('dialogo-extra').append(buscar);
    const lista = document.createElement('div');
    lista.className = 'rejilla-trabajos clientes-lista';
    const cancelar = document.createElement('button');
    cancelar.className = 'btn btn-rojo';
    cancelar.textContent = 'Cancelar';
    cancelar.addEventListener('click', () => cerrar(null));
    $('dialogo-botones').append(lista, cancelar);
    const normal = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const pintar = () => {
      const palabras = normal(buscar.value).split(/\s+/).filter(Boolean);
      lista.innerHTML = '';
      const visibles = clientesOrdenados().filter((c) =>
        palabras.every((w) => normal([c.nombre, c.direccion, c.telefono].join(' ')).includes(w)));
      if (!visibles.length) lista.innerHTML = '<p class="vacio">No hay ningún cliente con ese nombre.</p>';
      for (const c of visibles) {
        const b = document.createElement('button');
        b.className = 'cuadro-trabajo usado';
        const t = document.createElement('span');
        t.className = 'cuadro-texto';
        t.textContent = c.nombre;
        const d = document.createElement('small');
        d.textContent = [c.direccion, c.telefono ? 'Tel. ' + c.telefono : ''].filter(Boolean).join('\n') || ' ';
        const quitar = document.createElement('span');
        quitar.className = 'cuadro-quitar';
        quitar.textContent = '✕ quitar de la lista';
        quitar.addEventListener('click', (ev) => {
          ev.stopPropagation();
          if (!confirm(`¿Quitar a «${c.nombre}» de la lista de clientes?\n(Las notas ya hechas no cambian.)`)) return;
          datos.clientes = datos.clientes.filter((y) => y !== c);
          guardarDatos();
          pintarTextosTipo();
          pintar();
        });
        b.append(t, d, quitar);
        b.addEventListener('click', () => cerrar(c));
        lista.appendChild(b);
      }
    };
    buscar.addEventListener('input', pintar);
    pintar();
    buscar.focus();
  });
}

$('btn-clientes').addEventListener('click', async () => {
  const cli = await elegirCliente();
  if (!cli) return;
  ponerCliente(cli);
  avisar('✓ Datos de ' + cli.nombre + ' puestos');
});

// Al escribir un nombre que ya está guardado, se rellenan solos sus datos
$('c-nombre').addEventListener('change', () => {
  if (!actual) return;
  const clave = $('c-nombre').value.trim().toLowerCase();
  const cli = datos.clientes.find((c) => c.nombre.toLowerCase() === clave);
  const c = actual.cliente;
  if (cli && !c.telefono && !c.nif && !c.direccion && !c.obra) {
    ponerCliente(cli);
    avisar('✓ Datos de ' + cli.nombre + ' puestos');
  }
});

// Ventana para escribir otro IVA distinto (ej.: 5, 7,5…)
function pedirOtroIva(actualIva) {
  return new Promise((resolver) => {
    const cerrar = abrirDialogo('¿Qué IVA lleva este producto? (escribe solo el número, ej.: 5)', resolver);
    const campo = document.createElement('input');
    campo.type = 'text';
    campo.inputMode = 'decimal';
    campo.placeholder = 'Ej.: 5';
    if (!IVAS.includes(actualIva)) campo.value = formatoCantidad(actualIva);
    $('dialogo-extra').appendChild(campo);
    const aceptar = () => {
      const n = leerNumero(campo.value);
      if (isNaN(n) || n < 0 || n > 100) { campo.focus(); avisar('Escribe un número entre 0 y 100'); return; }
      cerrar(n);
    };
    campo.addEventListener('keydown', (e) => { if (e.key === 'Enter') aceptar(); });
    const ok = document.createElement('button');
    ok.className = 'btn btn-verde';
    ok.textContent = 'Aceptar';
    ok.addEventListener('click', aceptar);
    const no = document.createElement('button');
    no.className = 'btn btn-gris';
    no.textContent = 'Cancelar';
    no.addEventListener('click', () => cerrar(null));
    $('dialogo-botones').append(ok, no);
    setTimeout(() => campo.focus(), 30);
  });
}

function opcionesIva(sel, valor) {
  const lista = IVAS.includes(valor) ? IVAS : [...IVAS, valor];
  sel.innerHTML = lista.map((n) => `<option value="${n}">${n === 0 ? 'Sin IVA' : 'IVA ' + textoIva(n)}</option>`).join('') +
    '<option value="otro">Otro…</option>';
  sel.value = String(valor);
}

function pintarPartidas() {
  const cont = $('partidas');
  cont.innerHTML = '';
  actual.partidas.forEach((partida, i) => {
    const div = document.createElement('div');
    div.className = 'partida';
    div.innerHTML = `
      <span class="partida-num">${i + 1}</span>
      <label class="c-desc"><span class="etq">¿Qué producto es?</span>
        <textarea rows="1" data-campo="desc" placeholder="Ej.: Barra de pan"></textarea>
      </label>
      <label class="c-cant"><span class="etq">Cantidad</span>
        <input type="text" inputmode="decimal" data-campo="cant" placeholder="12">
      </label>
      <label class="c-ud"><span class="etq">Medida</span>
        <select data-campo="unidad">${UNIDADES.map((u) => `<option value="${u.v}">${u.t}</option>`).join('')}</select>
      </label>
      <label class="c-precio"><span class="etq">Precio con IVA (€)</span>
        <input type="text" inputmode="decimal" data-campo="precio" placeholder="0,90">
      </label>
      <label class="c-iva"><span class="etq">IVA</span>
        <select data-iva></select>
      </label>
      <div class="c-imp"><span class="etq">Importe</span><strong data-importe></strong></div>
      <button class="btn-quitar" data-accion="quitar" title="Quitar este producto" aria-label="Quitar este producto">🗑️</button>`;

    const ta = div.querySelector('[data-campo="desc"]');
    ta.value = partida.desc;
    div.querySelector('[data-campo="cant"]').value = partida.cant;
    const sel = div.querySelector('[data-campo="unidad"]');
    if (!UNIDADES.some((u) => u.v === partida.unidad)) {
      sel.insertAdjacentHTML('beforeend', `<option></option>`);
      sel.lastElementChild.value = partida.unidad;
      sel.lastElementChild.textContent = partida.unidad;
    }
    sel.value = partida.unidad;
    div.querySelector('[data-campo="precio"]').value = partida.precio;
    div.querySelector('[data-importe]').textContent = euros(importeDe(partida));

    const selIva = div.querySelector('[data-iva]');
    opcionesIva(selIva, ivaDe(partida));
    selIva.addEventListener('change', async () => {
      let n = Number(selIva.value);
      if (selIva.value === 'otro') {
        n = await pedirOtroIva(ivaDe(partida));
        if (n === null || n === undefined) { opcionesIva(selIva, ivaDe(partida)); return; }
      }
      partida.iva = n;
      opcionesIva(selIva, n);
      recalcular();
      cambiosPendientes();
    });

    div.querySelectorAll('[data-campo]').forEach((el) => {
      el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', () => {
        partida[el.dataset.campo] = el.value;
        if (el.tagName === 'TEXTAREA') ajustarAltura(el);
        div.querySelector('[data-importe]').textContent = euros(importeDe(partida));
        recalcular();
        cambiosPendientes();
      });
    });

    div.querySelector('[data-accion="quitar"]').addEventListener('click', async () => {
      if (partidaTieneContenido(partida)) {
        const ok = await preguntar(`¿Quitar el producto ${i + 1}?\n"${partida.desc.trim() || 'sin descripción'}"`, [
          { texto: 'Sí, quitarlo', clase: 'btn-rojo-lleno', valor: true },
          { texto: 'No, dejarlo', clase: 'btn-gris', valor: false },
        ]);
        if (!ok) return;
      }
      actual.partidas.splice(i, 1);
      if (!actual.partidas.length) actual.partidas.push(partidaVacia());
      pintarPartidas();
      recalcular();
      cambiosPendientes();
    });

    activarMayusculas(ta, 'frase');
    Corrector.activarCorrector(ta);
    cont.appendChild(div);
    requestAnimationFrame(() => ajustarAltura(ta));
  });
}

function ajustarAltura(ta) {
  ta.style.height = 'auto';
  ta.style.height = Math.max(ta.scrollHeight + 4, 44) + 'px';
}

function anadirPartida(datosPartida) {
  actual.partidas.push(Object.assign(partidaVacia(ivaDelUltimo()), datosPartida || {}));
  pintarPartidas();
  recalcular();
  cambiosPendientes();
  const ultima = $('partidas').lastElementChild;
  ultima.scrollIntoView({ behavior: 'smooth', block: 'center' });
  ultima.querySelector(datosPartida ? '[data-campo="cant"]' : 'textarea').focus({ preventScroll: true });
}

$('btn-anadir').addEventListener('click', () => anadirPartida());

// Productos típicos que vienen ya escritos (sin precio), agrupados, con el IVA que suelen llevar.
// El IVA se puede cambiar en cada nota.
const CATALOGO = {
  'Pan': [
    ['Barra de pan', 4], ['Pan de pueblo', 4], ['Hogaza', 4], ['Baguette', 4], ['Chapata', 4],
    ['Pan integral', 4], ['Pan de centeno', 4], ['Pan de molde', 4], ['Panecillos', 4], ['Pan rallado', 10],
    ['Picos', 10], ['Colines', 10],
  ],
  'Bollería': [
    ['Croissant', 10], ['Napolitana de chocolate', 10], ['Magdalenas', 10], ['Ensaimada', 10],
    ['Palmera', 10], ['Bizcocho', 10], ['Rosquillas', 10], ['Donuts', 10], ['Bollo suizo', 10],
  ],
  'Pastelería': [
    ['Tarta', 10], ['Pasteles variados', 10], ['Roscón de Reyes', 10], ['Galletas', 10],
    ['Pastas de té', 10], ['Torrijas', 10],
  ],
  'Salado': [
    ['Empanada', 10], ['Empanadillas', 10], ['Bocadillos', 10], ['Pizza', 10],
  ],
  'Tienda': [
    ['Leche', 4], ['Huevos', 4], ['Queso', 4], ['Harina', 4], ['Aceite de oliva', 4], ['Fruta', 4], ['Verdura', 4],
    ['Periódico', 4], ['Revista', 4], ['Yogures', 10], ['Mantequilla', 10], ['Embutido', 10], ['Jamón', 10],
    ['Azúcar', 10], ['Café', 10], ['Cacao en polvo', 10], ['Cereales', 10], ['Mermelada', 10], ['Galletas de paquete', 10],
    ['Chucherías', 10], ['Patatas fritas de bolsa', 10], ['Frutos secos', 10], ['Agua', 10], ['Zumo', 10],
    ['Helado', 10], ['Refresco', 21], ['Cerveza', 21], ['Vino', 21], ['Productos de limpieza', 21],
    ['Papel higiénico', 21], ['Pilas', 21], ['Bolsa', 21],
  ],
  'Otros': [
    ['Bebidas', 10], ['Café para llevar', 10], ['Portes / reparto', 21],
  ],
};
const USADOS = 'Mis productos';

function elegirTrabajo() {
  // Primero los productos ya usados (con su precio e IVA), después los de la lista típica
  // los productos escritos en esta nota también pasan a la lista
  if (actual) { recordarDeNota(actual); guardarDatos(); }
  const vistos = new Map();
  const mios = [...datos.productos].sort((a, b) => (b.usado || 0) - (a.usado || 0));
  for (const x of mios) {
    const clave = x.desc.trim().toLowerCase();
    if (clave && !vistos.has(clave)) vistos.set(clave, { ...x, desc: mayusculaInicial(x.desc.trim()), grupo: USADOS, propio: x });
  }
  for (const [grupo, trabajos] of Object.entries(CATALOGO)) {
    for (const [desc, iva] of trabajos) {
      const clave = desc.toLowerCase();
      if (!vistos.has(clave)) vistos.set(clave, { desc, unidad: 'ud', precio: '', cant: '', iva, grupo });
    }
  }
  let todos = [...vistos.values()];
  const grupos = ['Todos', ...(todos.some((x) => x.grupo === USADOS) ? [USADOS] : []), ...Object.keys(CATALOGO)];
  let grupoElegido = todos.some((x) => x.grupo === USADOS) ? USADOS : 'Todos';
  const normal = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/v/g, 'b').replace(/h/g, '');

  return new Promise((resolver) => {
    const cerrar = abrirDialogo('Elige el producto que quieras añadir:', resolver);
    $('dialogo-fondo').querySelector('.dialogo').classList.add('dialogo-grande');
    const cont = $('dialogo-botones');
    const buscar = document.createElement('input');
    buscar.type = 'search';
    buscar.className = 'dialogo-buscar';
    buscar.placeholder = '🔍 Escribe para buscar (ej.: barra, croissant, tarta…)';
    const chips = document.createElement('div');
    chips.className = 'grupos-trabajos';
    $('dialogo-extra').append(buscar, chips);   // el buscador y los grupos se quedan fijos arriba
    const lista = document.createElement('div');
    lista.className = 'rejilla-trabajos';
    lista.tabIndex = -1;
    const cancelar = document.createElement('button');
    cancelar.className = 'btn btn-rojo';
    cancelar.textContent = 'Cancelar';
    cont.append(lista, cancelar);
    cancelar.addEventListener('click', () => cerrar(null));

    const pintarGrupos = () => {
      chips.innerHTML = '';
      for (const g of grupos) {
        const b = document.createElement('button');
        b.className = 'btn btn-gris' + (g === grupoElegido ? ' activo' : '');
        b.textContent = g === USADOS ? '⭐ ' + g : g;
        b.addEventListener('click', () => { grupoElegido = g; pintarGrupos(); pintar(); });
        chips.appendChild(b);
      }
    };

    const pintar = () => {
      const palabras = normal(buscar.value).split(/\s+/).filter(Boolean);
      const visibles = todos.filter((x) =>
        (palabras.length || grupoElegido === 'Todos' || x.grupo === grupoElegido) &&
        palabras.every((w) => normal(x.desc).includes(w))).slice(0, 120);
      lista.innerHTML = '';
      $('dialogo-fondo').querySelector('.dialogo').scrollTop = 0;
      if (!visibles.length) lista.innerHTML = '<p class="vacio">No hay ningún producto con esas palabras.<br>Cierra esta ventana y escríbelo a mano: la próxima vez ya saldrá aquí.</p>';
      for (const x of visibles) {
        const b = document.createElement('button');
        b.className = 'cuadro-trabajo' + (x.grupo === USADOS ? ' usado' : '');
        const texto = document.createElement('span');
        texto.className = 'cuadro-texto';
        texto.textContent = x.desc.split('\n')[0];
        const detalle = document.createElement('small');
        const ivaTxt = ivaDe(x) === 0 ? 'sin IVA' : 'IVA ' + textoIva(ivaDe(x));
        detalle.textContent = x.grupo === USADOS && x.precio
          ? `${x.precio} € / ${x.unidad} · ${ivaTxt}`
          : `${x.grupo === USADOS ? '⭐ usado antes' : x.grupo} · ${ivaTxt}`;
        b.append(texto, detalle);
        if (x.propio) {
          // los productos propios se pueden quitar de la lista
          const quitar = document.createElement('span');
          quitar.className = 'cuadro-quitar';
          quitar.textContent = '✕ quitar de la lista';
          quitar.addEventListener('click', (ev) => {
            ev.stopPropagation();
            if (!confirm(`¿Quitar «${x.desc}» de la lista de productos?\n(Las notas ya hechas no cambian.)`)) return;
            datos.productos = datos.productos.filter((y) => y !== x.propio);
            guardarDatos();
            todos = todos.filter((y) => y !== x);
            pintar();
          });
          b.appendChild(quitar);
        }
        b.addEventListener('click', () => cerrar(x));
        lista.appendChild(b);
      }
    };
    buscar.addEventListener('input', pintar);
    pintarGrupos();
    pintar();
    buscar.focus();
  });
}

$('btn-habituales').addEventListener('click', async () => {
  const elegido = await elegirTrabajo();
  if (!elegido) return;
  // si el último producto está vacío, lo reutilizamos
  const ultima = actual.partidas[actual.partidas.length - 1];
  if (ultima && !partidaTieneContenido(ultima) && !ultima.cant) actual.partidas.pop();
  anadirPartida({ desc: elegido.desc, unidad: elegido.unidad, precio: elegido.precio, iva: ivaDe(elegido), cant: '' });
});

function irAPartida(i) {
  const tarjeta = $('partidas').children[i];
  if (!tarjeta) return;
  tarjeta.scrollIntoView({ behavior: 'smooth', block: 'center' });
  tarjeta.classList.add('resaltada');
  setTimeout(() => tarjeta.classList.remove('resaltada'), 1500);
  tarjeta.querySelector('textarea').focus({ preventScroll: true });
}

function pintarResumen() {
  if (!actual) return;
  const c = actual.cliente;
  $('r-cliente').textContent = `Nº ${actual.numero}${c.nombre ? ' · ' + c.nombre : ''}`;
  $('r-titulo-trabajos').textContent = `Productos (${actual.partidas.length})`;
  const lista = $('r-lista');
  lista.innerHTML = '';
  actual.partidas.forEach((x, i) => {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.title = 'Ir a este producto';
    b.innerHTML = '<span class="resumen-num"></span><span class="resumen-desc"></span><span class="resumen-imp"></span>';
    b.querySelector('.resumen-num').textContent = (i + 1) + '.';
    const desc = b.querySelector('.resumen-desc');
    desc.textContent = x.desc.trim() || 'sin escribir todavía';
    desc.classList.toggle('vacia', !x.desc.trim());
    b.querySelector('.resumen-imp').textContent = euros(importeDe(x));
    b.addEventListener('click', () => irAPartida(i));
    li.appendChild(b);
    lista.appendChild(li);
  });
  const t = calcularTotales(actual);
  pintarDesglose($('r-desglose'), t);
  $('r-total').textContent = euros(t.total);
}

// Escribe "Base 4 %: …  IVA 4 %: …" para cada tipo de IVA
function pintarDesglose(cont, t) {
  cont.innerHTML = '';
  const fila = (texto, valor) => {
    const div = document.createElement('div');
    div.innerHTML = '<span></span><strong></strong>';
    div.firstChild.textContent = texto;
    div.lastChild.textContent = valor;
    cont.appendChild(div);
  };
  if (!t.desglose.length) { fila('Suma de los productos', euros(0)); return; }
  for (const g of t.desglose) {
    if (!g.tipo) { fila('Productos sin IVA', euros(g.base)); continue; }
    fila(`Base al ${textoIva(g.tipo)}`, euros(g.base));
    fila(`   IVA ${textoIva(g.tipo)}`, euros(g.cuota));
  }
}

$('r-anadir').addEventListener('click', () => anadirPartida());

function recalcular() {
  pintarResumen();
  const t = calcularTotales(actual);
  pintarDesglose($('t-desglose'), t);
  $('t-total').textContent = euros(t.total);
}

function cambiosPendientes() {
  $('estado-guardado').textContent = 'Guardando…';
  clearTimeout(temporizadorGuardar);
  temporizadorGuardar = setTimeout(guardarAhora, 600);
}

function guardarAhora() {
  clearTimeout(temporizadorGuardar);
  temporizadorGuardar = null;
  if (!actual) return;
  actual.modificado = Date.now();
  if (guardarDatos()) $('estado-guardado').textContent = '✓ Guardado';
}

function presupuestoVacio(p) {
  const c = p.cliente;
  return !c.nombre && !c.telefono && !c.nif && !c.direccion && !c.obra && !p.notas &&
    p.partidas.every((x) => !partidaTieneContenido(x) && !x.cant);
}

// Sale del editor guardando; si el presupuesto está totalmente vacío lo descarta
function salirDelEditor() {
  if (!actual) return;
  if (temporizadorGuardar) guardarAhora();
  if (presupuestoVacio(actual)) {
    datos.presupuestos = datos.presupuestos.filter((p) => p.id !== actual.id);
  } else {
    actual.modificado = Date.now();
    recordarDeNota(actual);
  }
  guardarDatos();
  actual = null;
}

$('btn-volver').addEventListener('click', () => history.back());

$('btn-mas').addEventListener('click', async () => {
  const t = tipoDe(actual);
  const accion = await preguntar(`¿Qué quieres hacer con ${t.este}?`, [
    { texto: '📝 Descargar en Word (para cambiarla a mano)', clase: 'btn-verde', valor: 'word' },
    { texto: '📄 Hacer una copia (para el mismo pedido otro día)', clase: 'btn-azul', valor: 'copiar' },
    { texto: `🗑️ Borrar ${t.este}`, clase: 'btn-rojo', valor: 'borrar' },
    { texto: 'Cancelar', clase: 'btn-gris', valor: null },
  ]);
  if (accion === 'word') {
    if (!(await comprobarAntesDePDF())) return;
    guardarAhora();
    try {
      await descargarWord(actual);
      avisar('✓ Documento Word descargado en «Descargas». Ábrelo para cambiarlo e imprimirlo.', 6000);
    } catch (err) {
      console.error(err);
      preguntar('Ha habido un problema al crear el documento Word.\n(' + err.message + ')', [{ texto: 'Entendido', clase: 'btn-azul' }]);
    }
  } else if (accion === 'copiar') {
    guardarAhora();
    const copia = JSON.parse(JSON.stringify(actual));
    copia.id = nuevoId();
    copia.fecha = hoyISO();
    copia.numero = siguienteNumero(copia.fecha);
    copia.creado = copia.modificado = Date.now();
    datos.presupuestos.push(copia);
    guardarDatos();
    actual = null;
    history.replaceState({ pantalla: 'editor' }, '');
    abrirPresupuestoSinHistorial(copia.id);
    avisar('Copia creada. Ahora estás en la copia (Nº ' + copia.numero + ').', 6000);
  } else if (accion === 'borrar') {
    const seguro = await preguntar(`¿Seguro que quieres BORRAR ${t.el} Nº ${actual.numero}${actual.cliente.nombre ? ' de ' + actual.cliente.nombre : ''}?\n\nNo se puede deshacer.`, [
      { texto: 'Sí, borrarlo', clase: 'btn-rojo-lleno', valor: true },
      { texto: 'No, volver', clase: 'btn-gris', valor: false },
    ]);
    if (!seguro) return;
    clearTimeout(temporizadorGuardar);
    temporizadorGuardar = null;
    datos.presupuestos = datos.presupuestos.filter((p) => p.id !== actual.id);
    guardarDatos();
    actual = null;
    history.back();
    avisar('Nota borrada');
  }
});

function abrirPresupuestoSinHistorial(id) {
  const push = history.pushState;
  history.pushState = () => {};
  try { abrirPresupuesto(id); } finally { history.pushState = push; }
}

/* ---------------- PDF ---------------- */

function comprobarAntesDePDF() {
  if (!actual.partidas.some(partidaTieneContenido)) {
    preguntar('Todavía no hay ningún producto escrito.\nAñade al menos un producto antes de sacar el PDF.', [{ texto: 'Entendido', clase: 'btn-azul' }]);
    return Promise.resolve(false);
  }
  if (!actual.cliente.nombre.trim()) {
    return preguntar('No has puesto el nombre del cliente.\n¿Quieres seguir igualmente?', [
      { texto: 'Sí, seguir', clase: 'btn-azul', valor: true },
      { texto: 'No, voy a ponerlo', clase: 'btn-gris', valor: false },
    ]).then((ok) => {
      if (!ok) $('c-nombre').focus();
      return ok;
    });
  }
  return Promise.resolve(true);
}

function nombreArchivo(p) {
  const limpio = (s) => s.replace(/[\\/:*?"<>|]+/g, '').trim();
  return limpio(`${tipoDe(p).nombre} ${p.numero}${p.cliente.nombre ? ' - ' + p.cliente.nombre : ''}`) + '.pdf';
}

function generarPDF(p) {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const e = datos.empresa;
  const tipo = tipoDe(p);
  const AZUL = [138, 90, 43];   // color de la panadería (marrón)
  const GRIS = [90, 90, 90];
  const ANCHO = 210, MARGEN = 15, DERECHA = ANCHO - MARGEN;
  let y = MARGEN;

  doc.setProperties({ title: nombreArchivo(p).replace(/\.pdf$/, ''), creator: e.nombre || 'Notas' });

  // --- Logo y datos de la empresa ---
  let xTexto = MARGEN;
  if (e.logo) {
    try {
      const props = doc.getImageProperties(e.logo);
      const alto = 24;
      const ancho = Math.min(alto * props.width / props.height, 55);
      doc.addImage(e.logo, 'JPEG', MARGEN, y, ancho, ancho * props.height / props.width);
      xTexto = MARGEN + ancho + 5;
    } catch (err) { /* logo no válido: se ignora */ }
  }

  doc.setTextColor(...AZUL);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(e.nombre || '', xTexto, y + 6, { maxWidth: 105 - (xTexto - MARGEN) });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(...GRIS);
  const lineasEmpresa = [
    e.responsable,
    e.nif ? 'NIF: ' + e.nif : '',
    e.direccion,
    e.poblacion,
    [e.telefono ? 'Tel.: ' + e.telefono : '', e.email].filter(Boolean).join('  ·  '),
  ].filter(Boolean);
  let yEmp = y + 12;
  for (const l of lineasEmpresa) { doc.text(l, xTexto, yEmp); yEmp += 4.5; }

  // --- Título y número ---
  doc.setTextColor(...AZUL);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text(tipo.titulo, DERECHA, y + 7, { align: 'right' });
  doc.setFontSize(10);
  doc.setTextColor(30, 30, 30);
  const datosDoc = [['Nº:', p.numero], ['Fecha:', fechaLegible(p.fecha)]];
  let yDoc = y + 14;
  for (const [k, v] of datosDoc) {
    doc.setFont('helvetica', 'bold');
    doc.text(k, DERECHA - 32, yDoc, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.text(String(v || ''), DERECHA, yDoc, { align: 'right' });
    yDoc += 5;
  }

  y = Math.max(yEmp, yDoc, e.logo ? y + 26 : 0) + 4;
  doc.setDrawColor(...AZUL);
  doc.setLineWidth(0.6);
  doc.line(MARGEN, y, DERECHA, y);
  y += 6;

  // --- Cliente ---
  const c = p.cliente;
  const filasCliente = [
    ['Cliente:', c.nombre],
    ['DNI / NIF / CIF:', c.nif],
    ['Dirección:', c.direccion],
    ['Teléfono:', c.telefono],
    ['Entrega en:', c.obra],
  ].filter(([, v]) => v && v.trim());
  if (filasCliente.length) {
    const altoCaja = 8 + filasCliente.length * 5.5;
    doc.setFillColor(249, 244, 237);
    doc.setDrawColor(226, 214, 198);
    doc.setLineWidth(0.3);
    doc.roundedRect(MARGEN, y, ANCHO - 2 * MARGEN, altoCaja, 2, 2, 'FD');
    doc.setFontSize(8.5);
    doc.setTextColor(...AZUL);
    doc.setFont('helvetica', 'bold');
    doc.text('DATOS DEL CLIENTE', MARGEN + 4, y + 5);
    doc.setFontSize(10);
    let yc = y + 10.5;
    for (const [k, v] of filasCliente) {
      doc.setTextColor(...GRIS);
      doc.setFont('helvetica', 'bold');
      doc.text(k, MARGEN + 4, yc);
      doc.setTextColor(20, 20, 20);
      doc.setFont('helvetica', 'normal');
      doc.text(v.trim(), MARGEN + 36, yc, { maxWidth: ANCHO - 2 * MARGEN - 40 });
      yc += 5.5;
    }
    y += altoCaja + 7;
  }

  // --- Tabla de productos ---
  const filas = p.partidas.filter(partidaTieneContenido).map((x) => {
    const precio = leerNumero(x.precio);
    return [
      x.desc.trim(),
      formatoCantidad(cantidadDe(x)),
      x.unidad,
      isNaN(precio) ? '' : euros(precio),
      textoIva(ivaDe(x)),
      euros(importeDe(x)),
    ];
  });

  doc.autoTable({
    startY: y,
    head: [['Producto', 'Cantidad', 'Ud.', 'Precio', 'IVA', 'Importe']],
    foot: [[{ content: 'Precios con IVA incluido. Abajo, el desglose de la base y el IVA de cada tipo.', colSpan: 6 }]],
    footStyles: { fillColor: [255, 255, 255], textColor: [110, 110, 110], fontStyle: 'italic', fontSize: 8.5, lineWidth: 0 },
    showFoot: 'lastPage',
    body: filas,
    theme: 'grid',
    margin: { left: MARGEN, right: MARGEN, bottom: 22 },
    styles: { font: 'helvetica', fontSize: 10, cellPadding: 2.5, textColor: [25, 25, 25], lineColor: [210, 210, 210], lineWidth: 0.2, valign: 'middle' },
    headStyles: { fillColor: AZUL, textColor: 255, fontStyle: 'bold', halign: 'center' },
    alternateRowStyles: { fillColor: [250, 247, 243] },
    columnStyles: {
      0: { cellWidth: 'auto' },
      1: { cellWidth: 20, halign: 'right' },
      2: { cellWidth: 18, halign: 'center' },
      3: { cellWidth: 24, halign: 'right' },
      4: { cellWidth: 16, halign: 'center' },
      5: { cellWidth: 26, halign: 'right', fontStyle: 'bold' },
    },
  });
  y = doc.lastAutoTable.finalY + 6;

  // --- Totales: desglose por tipo de IVA ---
  const t = calcularTotales(p);
  const anchoTot = 110;
  const xT = DERECHA - anchoTot;
  if (y + t.desglose.length * 7 + 30 > 297 - 25) { doc.addPage(); y = MARGEN; }
  doc.autoTable({
    startY: y,
    head: [['Tipo de IVA', 'Base', 'IVA', 'Total']],
    body: t.desglose.map((g) => [g.tipo ? textoIva(g.tipo) : 'Sin IVA', euros(g.base), euros(g.cuota), euros(redondear(g.base + g.cuota))]),
    theme: 'grid',
    tableWidth: anchoTot,
    margin: { left: xT, right: MARGEN, bottom: 22 },
    styles: { font: 'helvetica', fontSize: 9.5, cellPadding: 2, textColor: [25, 25, 25], lineColor: [210, 210, 210], lineWidth: 0.2, halign: 'right' },
    headStyles: { fillColor: [240, 232, 222], textColor: [60, 40, 20], fontStyle: 'bold', halign: 'center' },
    columnStyles: { 0: { halign: 'center' } },
  });
  y = doc.lastAutoTable.finalY + 3;
  doc.setFillColor(...AZUL);
  doc.roundedRect(xT, y, anchoTot, 11, 1.5, 1.5, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(t.iva ? 'TOTAL (IVA incl.)' : 'TOTAL', xT + 3, y + 7.4);
  doc.text(euros(t.total), DERECHA - 3, y + 7.4, { align: 'right' });
  y += 19;

  // --- Notas ---
  const notas = notasDelDocumento(p);
  if (notas) {
    doc.setFontSize(9.5);
    const lineas = doc.splitTextToSize(notas, ANCHO - 2 * MARGEN);
    if (y + 8 + lineas.length * 4.5 > 297 - 25) { doc.addPage(); y = MARGEN; }
    doc.setTextColor(...AZUL);
    doc.setFont('helvetica', 'bold');
    doc.text(tipo.observaciones, MARGEN, y);
    y += 5;
    doc.setTextColor(40, 40, 40);
    doc.setFont('helvetica', 'normal');
    for (const l of lineas) {
      if (y > 297 - 25) { doc.addPage(); y = MARGEN; }
      doc.text(l, MARGEN, y);
      y += 4.5;
    }
    y += 6;
  }

  // --- Firmas ---
  if (y + 30 > 297 - 22) { doc.addPage(); y = MARGEN + 5; }
  y += 18;
  doc.setDrawColor(150, 150, 150);
  doc.setLineWidth(0.3);
  doc.line(MARGEN, y, MARGEN + 70, y);
  doc.line(DERECHA - 70, y, DERECHA, y);
  doc.setFontSize(9);
  doc.setTextColor(...GRIS);
  doc.setFont('helvetica', 'normal');
  doc.text(tipo.firmaCliente, MARGEN + 35, y + 5, { align: 'center' });
  doc.text('Firma de la empresa', DERECHA - 35, y + 5, { align: 'center' });

  // --- Pie de página ---
  const paginas = doc.getNumberOfPages();
  for (let i = 1; i <= paginas; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(140, 140, 140);
    doc.setFont('helvetica', 'normal');
    const pie = [e.nombre, e.telefono, e.email].filter(Boolean).join('  ·  ');
    doc.text(pie, MARGEN, 297 - 10);
    doc.text(`${tipo.nombre} ${p.numero}  ·  Página ${i} de ${paginas}`, DERECHA, 297 - 10, { align: 'right' });
  }

  return doc;
}

// Notas de esta nota + las notas fijas de la empresa
function notasDelDocumento(p) {
  return [p.notas, datos.empresa.notasNota].map((s) => (s || '').trim()).filter(Boolean).join('\n\n');
}

$('btn-descargar').addEventListener('click', async () => {
  if (!(await comprobarAntesDePDF())) return;
  guardarAhora();
  try {
    generarPDF(actual).save(nombreArchivo(actual));
    avisar('✓ PDF descargado. Lo encontrarás en la carpeta «Descargas».', 5000);
  } catch (err) {
    console.error(err);
    preguntar('Ha habido un problema al crear el PDF.\n(' + err.message + ')', [{ texto: 'Entendido', clase: 'btn-azul' }]);
  }
});

$('btn-imprimir').addEventListener('click', async () => {
  if (!(await comprobarAntesDePDF())) return;
  guardarAhora();
  try {
    const doc = generarPDF(actual);
    doc.autoPrint();
    const url = doc.output('bloburl');
    const ventana = window.open(url, '_blank');
    if (!ventana) {
      // si el navegador bloquea la ventana, al menos se descarga
      doc.save(nombreArchivo(actual));
      avisar('Se ha descargado el PDF. Ábrelo desde «Descargas» para imprimirlo.', 6000);
    }
  } catch (err) {
    console.error(err);
    preguntar('Ha habido un problema al preparar la impresión.\n(' + err.message + ')', [{ texto: 'Entendido', clase: 'btn-azul' }]);
  }
});

/* ---------------- Datos de la empresa ---------------- */

const camposEmpresa = ['nombre', 'responsable', 'nif', 'telefono', 'direccion', 'poblacion', 'email', 'notasNota'];
let logoTemporal = '';

function abrirEmpresa(primeraVez) {
  for (const k of camposEmpresa) $('e-' + k).value = datos.empresa[k] ?? '';
  $('e-corrector').checked = datos.empresa.corrector !== false;
  logoTemporal = datos.empresa.logo || '';
  pintarLogo();
  $('aviso-primera-vez').hidden = !primeraVez;
  $('btn-volver-empresa').hidden = !!primeraVez;
  irA('empresa');
}

function pintarLogo() {
  $('logo-vista').hidden = !logoTemporal;
  $('btn-quitar-logo').hidden = !logoTemporal;
  if (logoTemporal) $('logo-vista').src = logoTemporal;
}

$('btn-empresa').addEventListener('click', () => abrirEmpresa(false));
$('btn-volver-empresa').addEventListener('click', () => history.back());

$('btn-guardar-empresa').addEventListener('click', () => {
  if (!$('e-nombre').value.trim()) {
    preguntar('Escribe al menos el nombre de la empresa.', [{ texto: 'Entendido', clase: 'btn-azul' }])
      .then(() => $('e-nombre').focus());
    return;
  }
  for (const k of camposEmpresa) datos.empresa[k] = $('e-' + k).value.trim();
  datos.empresa.logo = logoTemporal;
  datos.empresa.corrector = $('e-corrector').checked;
  Corrector.setActivo(datos.empresa.corrector);
  if (guardarDatos()) {
    avisar('✓ Datos de la empresa guardados');
    if (history.state && history.state.pantalla === 'empresa') history.back();
    else { mostrar('inicio'); pintarLista(); }
  }
});

$('btn-logo').addEventListener('click', () => $('archivo-logo').click());
$('btn-quitar-logo').addEventListener('click', () => { logoTemporal = ''; pintarLogo(); });

$('archivo-logo').addEventListener('change', (ev) => {
  const archivo = ev.target.files[0];
  ev.target.value = '';
  if (!archivo) return;
  const lector = new FileReader();
  lector.onload = () => {
    const img = new Image();
    img.onload = () => {
      // reducimos la imagen para que ocupe poco
      const max = 500;
      const escala = Math.min(1, max / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * escala);
      canvas.height = Math.round(img.height * escala);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      logoTemporal = canvas.toDataURL('image/jpeg', 0.9);
      pintarLogo();
    };
    img.onerror = () => avisar('Esa imagen no se puede usar. Prueba con otra.');
    img.src = lector.result;
  };
  lector.readAsDataURL(archivo);
});

/* ---------------- Copias de seguridad ---------------- */

$('btn-exportar').addEventListener('click', () => {
  const contenido = JSON.stringify({ app: 'notas-panaderia', version: 1, fecha: new Date().toISOString(), ...datos }, null, 1);
  const blob = new Blob([contenido], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `Copia notas panaderia ${fechaLegible(hoyISO()).replace(/\//g, '-')}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  avisar('✓ Copia guardada en «Descargas»', 5000);
});

$('btn-importar').addEventListener('click', () => $('archivo-importar').click());

$('archivo-importar').addEventListener('change', (ev) => {
  const archivo = ev.target.files[0];
  ev.target.value = '';
  if (!archivo) return;
  const lector = new FileReader();
  lector.onload = async () => {
    let copia;
    try {
      copia = JSON.parse(lector.result);
      if (!copia || !Array.isArray(copia.presupuestos)) throw new Error('formato');
    } catch (e) {
      preguntar('Ese archivo no es una copia de seguridad válida.', [{ texto: 'Entendido', clase: 'btn-azul' }]);
      return;
    }
    if (copia.app !== 'notas-panaderia') {
      preguntar('Esa copia es de otra aplicación (por ejemplo, la de presupuestos).\nElige una copia de las notas de la panadería.', [{ texto: 'Entendido', clase: 'btn-azul' }]);
      return;
    }
    const ok = await preguntar(`La copia tiene ${copia.presupuestos.length} nota(s).\nSe añadirán a las que ya hay (no se borra nada).\n¿Seguir?`, [
      { texto: 'Sí, recuperar', clase: 'btn-verde', valor: true },
      { texto: 'Cancelar', clase: 'btn-gris', valor: false },
    ]);
    if (!ok) return;
    let nuevos = 0;
    for (const p of copia.presupuestos) {
      if (!p || !p.id || !p.cliente || !Array.isArray(p.partidas)) continue;
      const i = datos.presupuestos.findIndex((x) => x.id === p.id);
      if (i === -1) { datos.presupuestos.push(p); nuevos++; }
      else if ((p.modificado || 0) > (datos.presupuestos[i].modificado || 0)) datos.presupuestos[i] = p;
    }
    if (!datos.empresa.nombre && copia.empresa) datos.empresa = Object.assign(empresaVacia(), copia.empresa);
    // productos y clientes guardados de la copia
    for (const x of copia.productos || []) {
      if (x && x.desc && !datos.productos.some((y) => y.desc.toLowerCase() === x.desc.toLowerCase())) datos.productos.push(x);
    }
    for (const x of copia.clientes || []) {
      if (x && x.nombre && !datos.clientes.some((y) => y.nombre.toLowerCase() === x.nombre.toLowerCase())) datos.clientes.push(x);
    }
    for (const p of datos.presupuestos) recordarDeNota(p);
    guardarDatos();
    pintarLista();
    avisar(`✓ Copia recuperada (${nuevos} nota(s) nuevas)`, 5000);
  };
  lector.readAsText(archivo);
});

/* ---------------- Mensajes ---------------- */

// Abre la ventana de mensajes. Devuelve la función para cerrarla con un valor.
let cerrarDialogo = null;
function abrirDialogo(texto, resolver) {
  if (cerrarDialogo) cerrarDialogo(undefined);
  $('dialogo-texto').textContent = texto;
  $('dialogo-fondo').querySelector('.dialogo').classList.remove('dialogo-grande');
  $('dialogo-extra').innerHTML = '';
  $('dialogo-botones').innerHTML = '';
  const cerrar = (valor) => {
    if (cerrarDialogo !== cerrar) return;
    cerrarDialogo = null;
    $('dialogo-fondo').hidden = true;
    resolver(valor);
  };
  cerrarDialogo = cerrar;
  $('dialogo-fondo').hidden = false;
  $('dialogo-fondo').querySelector('.dialogo').scrollTop = 0;
  return cerrar;
}

// La ✕, la tecla Escape o pulsar fuera de la ventana la cierran sin hacer nada
$('dialogo-cerrar').addEventListener('click', () => { if (cerrarDialogo) cerrarDialogo(undefined); });
$('dialogo-fondo').addEventListener('click', (e) => {
  if (e.target === $('dialogo-fondo') && cerrarDialogo) cerrarDialogo(undefined);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && cerrarDialogo) cerrarDialogo(undefined);
});

function preguntar(texto, botones) {
  return new Promise((resolver) => {
    const cerrar = abrirDialogo(texto, resolver);
    const cont = $('dialogo-botones');
    for (const b of botones) {
      const btn = document.createElement('button');
      btn.className = 'btn ' + (b.clase || 'btn-gris');
      btn.textContent = b.texto;
      btn.addEventListener('click', () => cerrar(b.valor));
      cont.appendChild(btn);
    }
    cont.firstElementChild.focus();
  });
}

let temporizadorAviso = null;
function avisar(texto, ms = 3000) {
  const el = $('aviso-flotante');
  el.textContent = texto;
  el.hidden = false;
  clearTimeout(temporizadorAviso);
  temporizadorAviso = setTimeout(() => { el.hidden = true; }, ms);
}

/* ---------------- Arranque ---------------- */

window.addEventListener('beforeunload', () => { if (temporizadorGuardar) guardarAhora(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && temporizadorGuardar) guardarAhora(); });

if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

Corrector.setActivo(datos.empresa.corrector !== false);
for (const id of ['c-nombre', 'e-nombre', 'e-responsable']) activarMayusculas($(id), 'nombre');
for (const id of ['p-notas', 'c-direccion', 'c-obra', 'e-direccion', 'e-poblacion', 'e-notasNota']) activarMayusculas($(id), 'frase');
for (const id of ['c-nombre', 'p-notas', 'c-direccion', 'c-obra', 'e-direccion', 'e-poblacion', 'e-notasNota']) Corrector.activarCorrector($(id));

history.replaceState({ pantalla: 'inicio' }, '');
mostrar('inicio');
pintarLista();
if (!datos.empresa.nombre) abrirEmpresa(true);
