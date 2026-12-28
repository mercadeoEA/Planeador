// Guarda las tareas en este celular. Nada sale del dispositivo.
{
  const CLAVE = 'planeador-tareas';
  const leer = () => JSON.parse(localStorage.getItem(CLAVE) || '{}');
  const oyentes = [];
  const foto = () => ({ docs: Object.entries(leer()).map(([id, v]) => ({ id, data: () => v })), metadata: { fromCache: false } });
  const avisar = () => oyentes.forEach(f => f(foto()));
  const cambiar = f => { const d = leer(); f(d); localStorage.setItem(CLAVE, JSON.stringify(d)); avisar(); };
  const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const doc = id => ({
    id,
    set: async v => cambiar(d => { d[id] = { ...v }; }),
    update: async v => cambiar(d => { if (!d[id]) throw new Error('No existe'); d[id] = { ...d[id], ...v }; }),
    delete: async () => cambiar(d => { delete d[id]; })
  });
  const db = {
    doc: ruta => doc(ruta.split('/')[1]),
    collection: () => ({
      doc: () => doc(nuevoId()),
      add: async v => doc(nuevoId()).set(v),
      onSnapshot: f => { oyentes.push(f); f(foto()); }
    })
  };
  addEventListener('storage', e => { if (e.key === CLAVE) avisar(); });
  window.claude = { use: async () => db };
  window.copia = {
    texto: () => JSON.stringify({ app: 'planeador', version: 1, tareas: leer() }),
    recuperar: t => {
      const o = JSON.parse(t);
      if (o?.app !== 'planeador' || !o.tareas || typeof o.tareas !== 'object' || Array.isArray(o.tareas)) throw new Error('Archivo no válido');
      const v = Object.entries(o.tareas).filter(([, x]) => x && typeof x.t === 'string');
      cambiar(d => v.forEach(([id, x]) => { d[id] = x; }));
      return v.length;
    }
  };
}
