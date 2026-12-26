// Dados que só existem no aparelho, em IndexedDB (uma linha por coleção; fotos em linhas próprias).
// cfg, estado e fila continuam em localStorage: a gravação síncrona garante a fila mesmo se o app fechar em seguida.
import { ui } from './estado.js';

export const D = { sessoes: [], cardio: [], medidas: [], fotos: [], recuperacao: [], nutricao: [], favoritos: [], planos: [], notas: [], ajustes: [], lembretes: [], marcas: [] };
let db = null;
const pedir = r => new Promise((ok, erro) => { r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error); });
const loja = modo => db.transaction('kv', modo).objectStore('kv');

export async function abrir() {
  try {
    const r = indexedDB.open('training-os', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    db = await pedir(r);
    db.onversionchange = () => db.close();
    for (const k of Object.keys(D)) D[k] = (await pedir(loja('readonly').get(k))) || [];
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  } catch { db = null; }
}
export async function gravar(k, v = D[k]) {
  try {
    if (!db) throw new Error('sem banco');
    const l = loja('readwrite'), fim = new Promise((ok, erro) => { l.transaction.oncomplete = ok; l.transaction.onabort = l.transaction.onerror = () => erro(l.transaction.error); });
    v === null ? l.delete(k) : l.put(v, k);
    await fim; return true;
  } catch { ui.toast('Não consegui gravar neste aparelho. Verifique o espaço livre.', 6000); return false; }
}
export const lerFoto = id => db ? pedir(loja('readonly').get('foto:' + id)) : Promise.resolve(null);

// Substitui o item de mesmo id e mantém a coleção em ordem de data
export function guardar(col, item) {
  D[col] = (D[col].some(x => x.id === item.id) ? D[col].map(x => x.id === item.id ? item : x) : D[col].concat(item)).sort((a, b) => String(a.data || '').localeCompare(String(b.data || '')));
  return gravar(col);
}
export const remover = (col, id) => { D[col] = D[col].filter(x => x.id !== id); return gravar(col); };
