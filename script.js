/* ============================================================
   CONFIGURACIÓN DE FIREBASE
   ============================================================ */
const firebaseConfig = {
    apiKey: "AIzaSyDMabE70hIApcNU5RY3_WEEIF-BWUzO0K4",
    authDomain: "kerim-music-a9c46.firebaseapp.com",
    projectId: "kerim-music-a9c46",
    storageBucket: "kerim-music-a9c46.firebasestorage.app",
    messagingSenderId: "470731440209",
    appId: "1:470731440209:web:f6eba4784027a5d8c57870",
    measurementId: "G-LBHTKL8KDK"
};

firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();
const auth = firebase.auth();

/* ============================================================
   NUEVA LÓGICA DE CATEGORÍAS
   ============================================================ */
window.__currentCategory = 'musica';
window.__getCategoryOfItem = function(item) {
    if (!item) return 'musica';
    const title = (item.querySelector('.item-title')?.textContent || '').toLowerCase();
    const subtitle = (item.querySelector('.item-subtitle')?.textContent || '').toLowerCase();
    const album = (item.querySelector('.Album')?.textContent || '').toLowerCase();
    const fullText = title + ' ' + subtitle + ' ' + album;

    if (item.dataset.podcast === '1') return 'podcast';
    if (/\bbeats?\b/i.test(fullText)) return 'beats';
    if (/dormir|meditar|relax|sleep|meditation|relajación|relajacion|calma|zen/i.test(fullText)) return 'dormir';
    return 'musica';
};

/* ============================================================
   0. AUTENTICACIÓN OBLIGATORIA CON GOOGLE
   ============================================================ */
const googleProvider = new firebase.auth.GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

function isWebView() {
    const ua = navigator.userAgent || navigator.vendor || window.opera || '';
    return (
        /\bwv\b/.test(ua) ||
        (/iPhone|iPod|iPad/.test(ua) && !/Safari/.test(ua)) ||
        (typeof window.AndroidBridge !== 'undefined') ||
        (/Version\/[\d.]+.*Chrome/.test(ua) && /; wv\)/.test(ua)) ||
        (/FBAN|FBAV|Instagram|Line/.test(ua))
    );
}

const authGate      = document.getElementById('auth-gate');
const authBtn       = document.getElementById('auth-google-btn');
const authErrorEl   = document.getElementById('auth-gate-error');
const appContainer  = document.querySelector('.app-container');

function showAuthGate() {
    if (authGate) { authGate.classList.remove('hidden'); authGate.setAttribute('aria-hidden', 'false'); }
    if (appContainer) appContainer.classList.add('auth-locked');
    document.body.style.overflow = 'hidden';
}
function hideAuthGate() {
    if (authGate) { authGate.classList.add('hidden'); authGate.setAttribute('aria-hidden', 'true'); }
    if (appContainer) appContainer.classList.remove('auth-locked');
    document.body.style.overflow = '';
}
function setAuthError(msg) { if (authErrorEl) authErrorEl.textContent = msg || ''; }

showAuthGate();

auth.getRedirectResult()
    .then((result) => { if (result && result.user) console.log('✅ Vuelto de redirect:', result.user.email); })
    .catch((err) => {
        console.error('Error en getRedirectResult:', err);
        if (err && err.code) {
            let msg = 'Error al iniciar sesión con Google.';
            if (err.code === 'auth/unauthorized-domain') msg = 'Dominio no autorizado en Firebase.';
            else if (err.code === 'auth/network-request-failed') msg = 'Sin conexión. Revisa tu internet.';
            else if (err.code === 'auth/operation-not-allowed') msg = 'Google no está habilitado en Firebase.';
            setAuthError(msg);
        }
    });

auth.onAuthStateChanged(async (user) => {
    if (user) {
        window.__currentUser = user;
        console.log('✅ Sesión iniciada:', user.email, '| UID:', user.uid);
        hideAuthGate();

        const userNameEl = document.getElementById('submenu-user-name');
        const userSubEl  = document.getElementById('submenu-user-sub');

        if (userNameEl) {
            let displayName = user.displayName || user.email || user.uid;
            let subText = user.email ? user.email : 'Perfil de usuario';
            try {
                const docRef = db.collection('historial_usuarios').doc(user.uid);
                const docSnap = await docRef.get();
                if (docSnap.exists) {
                    const data = docSnap.data();
                    if (data.nombre) displayName = data.nombre;
                    else if (data.name) displayName = data.name;
                    else if (data.displayName) displayName = data.displayName;
                    if (data.rol) subText = data.rol;
                }
            } catch (e) { console.warn('No se pudo obtener el nombre desde Firestore:', e); }
            userNameEl.textContent = displayName;
            if (userSubEl) userSubEl.textContent = subText;
        }

        try {
            const docRef = db.collection('historial_usuarios').doc(user.uid);
            const docSnap = await docRef.get();
            const baseData = {
                nombre: user.displayName || (user.email ? user.email.split('@')[0] : '') || 'Usuario',
                email:  (user.email || '').toLowerCase(),
                foto:   user.photoURL || ''
            };
            if (!docSnap.exists) {
                await docRef.set(baseData, { merge: true });
                console.log('🆕 Perfil de usuario creado en historial_usuarios');
            } else {
                const existing = docSnap.data() || {};
                const update = {};
                if (!existing.nombre && baseData.nombre) update.nombre = baseData.nombre;
                if (!existing.email  && baseData.email)  update.email  = baseData.email;
                if (!existing.foto   && baseData.foto)   update.foto   = baseData.foto;
                if (Object.keys(update).length) {
                    await docRef.set(update, { merge: true });
                    console.log('🔄 Perfil de usuario sincronizado:', update);
                }
            }
        } catch (e) { console.warn('No se pudo sincronizar nombre/email en Firestore:', e); }

        await cargarOyentesDeTodas();
        if (typeof window.__cargarHistorialUsuario === 'function') {
            await window.__cargarHistorialUsuario();
            if (typeof window.__buildListenAgain === 'function') window.__buildListenAgain();
        }
        if (typeof window.__cargarPlaylistsUsuario === 'function') {
            await window.__cargarPlaylistsUsuario();
            if (typeof window.__buildListenAgain === 'function') window.__buildListenAgain();
        }
    } else {
        window.__currentUser = null;
        console.log('🔒 Sin sesión. App bloqueada.');
        showAuthGate();
        const userNameEl = document.getElementById('submenu-user-name');
        const userSubEl  = document.getElementById('submenu-user-sub');
        if (userNameEl) userNameEl.textContent = 'UID del usuario';
        if (userSubEl) userSubEl.textContent = '(A qui va el nombre de usuario)';
    }
});

if (authBtn) {
    authBtn.addEventListener('click', async () => {
        setAuthError('');
        authBtn.disabled = true;
        const originalHTML = authBtn.innerHTML;
        authBtn.innerHTML = '<span>Conectando…</span>';
        try {
            if (isWebView()) await auth.signInWithRedirect(googleProvider);
            else             await auth.signInWithPopup(googleProvider);
        } catch (err) {
            console.error('Error al iniciar sesión:', err);
            let msg = 'No se pudo iniciar sesión. Intenta de nuevo.';
            if (err && err.code === 'auth/popup-closed-by-user')        msg = 'Cancelaste el inicio de sesión.';
            else if (err && err.code === 'auth/popup-blocked')           msg = 'Permite las ventanas emergentes para iniciar sesión.';
            else if (err && err.code === 'auth/network-request-failed')  msg = 'Sin conexión. Revisa tu internet.';
            else if (err && err.code === 'auth/unauthorized-domain')     msg = 'Dominio no autorizado en Firebase.';
            setAuthError(msg);
        } finally {
            authBtn.disabled = false;
            authBtn.innerHTML = originalHTML;
        }
    });
}

/* ============================================================
   0.2. SISTEMA DE OYENTES ÚNICOS
   ============================================================ */
const DIAS_VENTANA = 28;
let oyentesCache = {};

function esNuevoOyente(nombreCancion, uid) {
    const data = oyentesCache[nombreCancion] || {};
    const fecha = data[uid];
    if (!fecha) return true;
    const diffDias = (Date.now() - fecha.getTime()) / (1000 * 60 * 60 * 24);
    return diffDias >= DIAS_VENTANA;
}

function contarOyentes(nombreCancion) {
    const data = oyentesCache[nombreCancion] || {};
    const ahora = Date.now();
    const limite = ahora - DIAS_VENTANA * 24 * 60 * 60 * 1000;
    let count = 0;
    for (const uid in data) {
        const fecha = data[uid];
        if (fecha && fecha.getTime() >= limite) count++;
    }
    return count;
}

async function registrarOyente(nombreCancion) {
    const user = firebase.auth().currentUser;
    if (!user) return;
    const uid = user.uid;
    if (!oyentesCache[nombreCancion]) oyentesCache[nombreCancion] = {};
    oyentesCache[nombreCancion][uid] = new Date();
    const item = buscarItemPorTitulo(nombreCancion);
    if (item) pintarReproducciones(item, contarOyentes(nombreCancion));
    try {
        const docRef = db.collection('oyentes_canciones').doc(nombreCancion);
        const docSnap = await docRef.get();
        if (docSnap.exists) {
            await docRef.update({ [`oyentes.${uid}`]: firebase.firestore.FieldValue.serverTimestamp() });
        } else {
            await docRef.set({ oyentes: { [uid]: firebase.firestore.FieldValue.serverTimestamp() } });
        }
    } catch (e) { console.error('Error al registrar oyente:', e); }
}

async function cargarOyentesCancion(nombreCancion) {
    try {
        const docRef = db.collection('oyentes_canciones').doc(nombreCancion);
        const docSnap = await docRef.get();
        if (docSnap.exists) {
            const data = docSnap.data();
            const oyentes = data.oyentes || {};
            oyentesCache[nombreCancion] = {};
            for (const uid in oyentes) {
                const fecha = oyentes[uid];
                if (fecha && typeof fecha.toDate === 'function') oyentesCache[nombreCancion][uid] = fecha.toDate();
            }
        } else { oyentesCache[nombreCancion] = {}; }
    } catch (e) { oyentesCache[nombreCancion] = {}; }
}

async function cargarOyentesDeTodas() {
    const items = document.querySelectorAll('.playlist-item');
    const promesas = [];
    items.forEach(item => {
        const titulo = item.querySelector('.item-title')?.textContent.trim() || '';
        if (!titulo) return;
        promesas.push(cargarOyentesCancion(titulo).then(() => {
            pintarReproducciones(item, contarOyentes(titulo));
        }));
    });
    await Promise.all(promesas);
    console.log('🔥 Oyentes cargados para todas las canciones');
}

function buscarItemPorTitulo(titulo) {
    const items = document.querySelectorAll('.playlist-item');
    for (const item of items) {
        const t = item.querySelector('.item-title')?.textContent.trim() || '';
        if (t === titulo) return item;
    }
    return null;
}

/* ============================================================
   0.3. HISTORIAL DE REPRODUCCIONES POR USUARIO
   ============================================================ */
const MAX_HISTORIAL = 50;
let historialCache = [];

async function cargarHistorialUsuario() {
    const user = firebase.auth().currentUser;
    if (!user) { historialCache = []; return; }
    try {
        const docRef = db.collection('historial_usuarios').doc(user.uid);
        const docSnap = await docRef.get();
        if (docSnap.exists) {
            const data = docSnap.data();
            const canciones = Array.isArray(data.canciones) ? data.canciones : [];
            historialCache = canciones
                .map(c => ({
                    titulo: c.titulo,
                    fecha: (c.fecha && typeof c.fecha.toDate === 'function') ? c.fecha.toDate() : new Date(0)
                }))
                .filter(c => c.titulo)
                .sort((a, b) => b.fecha - a.fecha)
                .slice(0, MAX_HISTORIAL);
        } else { historialCache = []; }
    } catch (e) { historialCache = []; }
}

async function guardarEnHistorial(titulo) {
    const user = firebase.auth().currentUser;
    if (!user || !titulo) return;
    historialCache = historialCache.filter(c => c.titulo !== titulo);
    historialCache.unshift({ titulo, fecha: new Date() });
    if (historialCache.length > MAX_HISTORIAL) historialCache.length = MAX_HISTORIAL;
    if (typeof window.__buildListenAgain === 'function') window.__buildListenAgain();
    try {
        const docRef = db.collection('historial_usuarios').doc(user.uid);
        const docSnap = await docRef.get();
        const nuevasCanciones = historialCache.map(c => ({
            titulo: c.titulo,
            fecha: firebase.firestore.Timestamp.fromDate(c.fecha)
        }));
        if (docSnap.exists) await docRef.update({ canciones: nuevasCanciones });
        else await docRef.set({ canciones: nuevasCanciones });
    } catch (e) { console.warn('Error al guardar historial:', e); }
}

window.__cargarHistorialUsuario = cargarHistorialUsuario;
window.__guardarEnHistorial = guardarEnHistorial;
window.__getHistorialCache = () => historialCache;

/* ============================================================
   0.4. SISTEMA DE PLAYLISTS "VOLVER A OÍR"
   ============================================================ */
const MAX_CANCIONES_POR_PLAYLIST = 10;
const MAX_COMPLETADAS = 300;
let completadasCache = [];
let playlistsExclusionsCache = {};

async function cargarPlaylistsUsuario() {
    const user = firebase.auth().currentUser;
    if (!user) { completadasCache = []; playlistsExclusionsCache = {}; return; }
    try {
        const docRef = db.collection('historial_usuarios').doc(user.uid);
        const docSnap = await docRef.get();
        if (docSnap.exists) {
            const data = docSnap.data();
            const completadas = Array.isArray(data.canciones_completadas) ? data.canciones_completadas : [];
            completadasCache = completadas
                .map(c => ({
                    titulo: c.titulo || '',
                    fecha: (c.fecha && typeof c.fecha.toDate === 'function') ? c.fecha.toDate() : new Date(0)
                }))
                .filter(c => c.titulo)
                .slice(-MAX_COMPLETADAS);
            playlistsExclusionsCache = (data.playlists_edits && typeof data.playlists_edits === 'object')
                ? data.playlists_edits : {};
        } else {
            completadasCache = [];
            playlistsExclusionsCache = {};
        }
    } catch (e) {
        completadasCache = [];
        playlistsExclusionsCache = {};
    }
}

async function guardarCompletadasEnHistorial() {
    const user = firebase.auth().currentUser;
    if (!user) return;
    try {
        const docRef = db.collection('historial_usuarios').doc(user.uid);
        const docSnap = await docRef.get();
        const dataToSave = {
            canciones_completadas: completadasCache.map(c => ({
                titulo: c.titulo,
                fecha: firebase.firestore.Timestamp.fromDate(c.fecha)
            }))
        };
        if (docSnap.exists) await docRef.update(dataToSave);
        else await docRef.set(dataToSave);
    } catch (e) { console.warn('Error al guardar completadas:', e); }
}

async function guardarEnPlaylist(titulo) {
    const user = firebase.auth().currentUser;
    if (!user || !titulo) return;
    completadasCache = completadasCache.filter(c => c.titulo !== titulo);
    completadasCache.push({ titulo, fecha: new Date() });
    if (completadasCache.length > MAX_COMPLETADAS) completadasCache = completadasCache.slice(-MAX_COMPLETADAS);
    await guardarCompletadasEnHistorial();
    if (typeof window.__buildListenAgain === 'function') window.__buildListenAgain();
}

function computePlaylistsFromCompletadas() {
    const playlists = [];
    const total = completadasCache.length;
    for (let i = 0; i < total; i += MAX_CANCIONES_POR_PLAYLIST) {
        const chunk = completadasCache.slice(i, i + MAX_CANCIONES_POR_PLAYLIST);
        if (!chunk.length) continue;
        const idx = Math.floor(i / MAX_CANCIONES_POR_PLAYLIST) + 1;
        const plId = 'pl_' + idx;
        const exclusions = playlistsExclusionsCache[plId] || {};
        const excluidas = Array.isArray(exclusions.excluidas) ? exclusions.excluidas : [];
        const cancionesFiltradas = chunk.filter(c => !excluidas.includes(c.titulo));
        if (!cancionesFiltradas.length) continue;
        playlists.push({
            id: plId,
            nombre: 'Volver a Oír',
            fecha: chunk[0].fecha,
            canciones: cancionesFiltradas,
            isOwner: true
        });
    }
    return playlists;
}

window.__cargarPlaylistsUsuario = cargarPlaylistsUsuario;
window.__guardarEnPlaylist     = guardarEnPlaylist;
window.__getPlaylistsCache     = computePlaylistsFromCompletadas;

window.__guardarEdicionPlaylist = async function (playlist, excluidas) {
    const user = firebase.auth().currentUser;
    if (!user || !playlist || !Array.isArray(excluidas)) return;
    if (!playlistsExclusionsCache[playlist.id]) playlistsExclusionsCache[playlist.id] = {};
    const previas = Array.isArray(playlistsExclusionsCache[playlist.id].excluidas)
        ? playlistsExclusionsCache[playlist.id].excluidas : [];
    playlistsExclusionsCache[playlist.id].excluidas = Array.from(new Set([...previas, ...excluidas]));
    try {
        const docRef = db.collection('historial_usuarios').doc(user.uid);
        await docRef.set({ playlists_edits: playlistsExclusionsCache }, { merge: true });
    } catch (e) { throw e; }

    try {
        const cancionesFiltradas = playlist.canciones.filter(c => !excluidas.includes(c.titulo));
        const plRoot = document.getElementById('playlist');
        function findItem(titulo) {
            if (!plRoot) return null;
            const n = String(titulo || '').toLowerCase().trim();
            if (!n) return null;
            for (const it of plRoot.querySelectorAll('.playlist-item')) {
                const t = (it.querySelector('.item-title')?.textContent || '').trim().toLowerCase();
                if (t === n) return it;
            }
            return null;
        }
        const cancionesSync = cancionesFiltradas.map(c => {
            const it = findItem(c.titulo);
            return {
                titulo: c.titulo,
                portada: (it && it.querySelector('.thumbnail img')?.src) || c.portada || '',
                subtitulo: (it && it.querySelector('.item-subtitle')?.textContent.trim()) || c.subtitulo || ''
            };
        });
        let portada = '';
        for (const c of cancionesSync) { if (c.portada) { portada = c.portada; break; } }
        const snap = await db.collection('playlists_compartidas')
            .where('de', '==', user.uid)
            .where('playlistId', '==', playlist.id)
            .get();
        if (!snap.empty) {
            await Promise.all(snap.docs.map(d => d.ref.update({ canciones: cancionesSync, portada })));
        }
    } catch (e) { console.warn('Error sincronizando compartidas:', e); }
};

/* ============================================================
   1. DATOS GLOBALES Y UTILIDADES
   ============================================================ */
let firebaseDocsCache = [];
window.__showAllSongs = false;
window.__omegaShuffleOn = true;

function normalizeStr(str) {
    return String(str || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]/g, '');
}

function findFirebaseDoc(songTitle) {
    if (!songTitle || !firebaseDocsCache.length) return null;
    const nTitle = normalizeStr(songTitle);
    if (!nTitle) return null;
    for (const doc of firebaseDocsCache) if (normalizeStr(doc.id) === nTitle) return doc;
    for (const doc of firebaseDocsCache) {
        const nId = normalizeStr(doc.id);
        if (nId && (nId.includes(nTitle) || nTitle.includes(nId))) return doc;
    }
    const prefix = nTitle.substring(0, Math.min(nTitle.length, 6));
    if (prefix.length >= 4) {
        for (const doc of firebaseDocsCache) if (normalizeStr(doc.id).startsWith(prefix)) return doc;
    }
    return null;
}

async function cargarDocsDeFirebase() {
    try {
        const snap = await db.collection('Radio_Muisc').get();
        firebaseDocsCache = snap.docs.map(d => ({ id: d.id, ref: d.ref, data: d.data() || {} }));
    } catch (e) { console.warn('⚠️ No se pudieron cargar docs:', e); }
}

function pintarReproducciones(item, count) {
    if (!item) return;
    const info = item.querySelector('.item-info');
    if (!info) return;
    let badge = info.querySelector('.item-plays');
    if (!badge) {
        badge = document.createElement('span');
        badge.className = 'item-plays';
        info.appendChild(badge);
    }
    badge.textContent = `👥 ${count} oyente${count === 1 ? '' : 's'}`;
}

window.__artistFilter = null;
window.__artistFilterName = '';

function clearArtistFilter() {
    window.__artistFilter = null;
    window.__artistFilterName = '';
    document.dispatchEvent(new CustomEvent('omega:artistmode', { detail: { active: false } }));
}

function setArtistFilter(items, name) {
    if (!items || !items.length) return;
    window.__artistFilter = items.slice();
    window.__artistFilterName = name || '';
    document.dispatchEvent(new CustomEvent('omega:artistmode', { detail: { active: true, name: name || '' } }));
}

/* ============================================================
   3. REPRODUCTOR PRINCIPAL
   ============================================================ */
document.addEventListener('DOMContentLoaded', () => {

    const playButton     = document.getElementById('play-button');
    const playIcon       = document.getElementById('play-icon');
    const audioPlayer    = document.getElementById('audio-player');
    const progressBar    = document.getElementById('progress-bar');
    const currentTimeEl  = document.getElementById('current-time');
    const durationEl     = document.getElementById('duration');
    const playerTitle    = document.getElementById('player-title');
    const playerCover    = document.getElementById('player-cover');
    const player         = document.getElementById('player');
    const playlist       = document.getElementById('playlist');

    if (!audioPlayer || !playlist) return;

    function esRecursoLocal(item) {
        if (!item) return false;
        if (item.dataset.offline === '1') return true;
        const src = item.dataset.src || '';
        return src.startsWith('blob:') || src.startsWith('data:');
    }

    function hayConexion() {
        return navigator.onLine !== false;
    }

    function puedeReproducir(item) {
        if (!item) return false;
        if (esRecursoLocal(item)) return true;
        return hayConexion();
    }

    let _offlineToastTimer = null;
    function avisarSinConexion() {
        let toast = document.getElementById('omega-toast');
        if (!toast) {
            toast = document.createElement('div');
            toast.id = 'omega-toast';
            toast.setAttribute('role', 'status');
            toast.setAttribute('aria-live', 'polite');
            document.body.appendChild(toast);
        }
        toast.textContent = 'Sin conexión a Internet';
        toast.classList.remove('visible');
        void toast.offsetWidth;
        toast.classList.add('visible');
        clearTimeout(_offlineToastTimer);
        _offlineToastTimer = setTimeout(() => {
            toast.classList.remove('visible');
        }, 2000);
    }

    let currentItem = null;
    let isSkipping  = false;

    const ICON_PLAY  = '<polygon points="5,3 19,12 5,21" fill="#ffffff" />';
    const ICON_PAUSE = '<rect x="6" y="4" width="4" height="16" fill="#ffffff" />' +
                       '<rect x="14" y="4" width="4" height="16" fill="#ffffff" />';

    function haptic(ms) {
        if (navigator.vibrate) { try { navigator.vibrate(ms || 12); } catch (_) {} }
    }

    function attachRipple(el, options) {
        if (!el || el.dataset.rippleReady === '1') return;
        el.dataset.rippleReady = '1';
        if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
        el.classList.add('ripple-host');
        el.addEventListener('pointerdown', (e) => {
            const rect = el.getBoundingClientRect();
            const size = Math.max(rect.width, rect.height);
            const x = (e.clientX || rect.left + rect.width / 2) - rect.left;
            const y = (e.clientY || rect.top + rect.height / 2) - rect.top;
            const ripple = document.createElement('span');
            ripple.className = 'ripple';
            ripple.style.width = ripple.style.height = size + 'px';
            ripple.style.left = (x - size / 2) + 'px';
            ripple.style.top  = (y - size / 2) + 'px';
            el.appendChild(ripple);
            ripple.addEventListener('animationend', () => ripple.remove());
        });
        el.addEventListener('pointerdown', () => haptic(options && options.haptic), { passive: true });
    }

    ['.menu-btn', '.heart-search-btn', '.share-btn', '.close-submenu', '.submenu-link', '.play-button'].forEach(selector => {
        document.querySelectorAll(selector).forEach(el => attachRipple(el));
    });
    document.querySelectorAll('.playlist-item').forEach(el => {
        attachRipple(el, { haptic: 0 });
        el.style.setProperty('--ripple-color', 'rgba(255, 255, 255, 0.10)');
    });

    function formatTime(seconds) {
        if (!isFinite(seconds) || seconds < 0) return '0:00';
        const minutes = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        return `${minutes}:${secs < 10 ? '0' : ''}${secs}`;
    }
    function updateProgress(percent) {
        if (!progressBar) return;
        const value = Math.min(100, Math.max(0, percent));
        progressBar.style.setProperty('--progress', `${value}%`);
        progressBar.setAttribute('aria-valuenow', Math.round(value));
    }
    function updateIcon(playing) {
        if (!playIcon || !playButton) return;
        playIcon.innerHTML = playing ? ICON_PAUSE : ICON_PLAY;
        playIcon.style.marginLeft = playing ? '0' : '3px';
        playButton.setAttribute('aria-label', playing ? 'Pausar' : 'Reproducir');
    }
    function getAllItems() { return Array.from(playlist.querySelectorAll('.playlist-item')); }
    function isShuffleOn() { return window.__omegaShuffleOn !== false; }
    function getItemTitle(item) {
        if (!item) return '';
        return item.querySelector('.item-title')?.textContent.trim() || item.dataset.title?.trim() || '';
    }
    function getItemCover(item) {
        if (!item) return '';
        const img = item.querySelector('.thumbnail img');
        if (img && img.getAttribute('src')) return img.src;
        return item.dataset.cover || '';
    }
    function getCandidateItems() {
        const all = getAllItems();
        if (window.__artistFilter && window.__artistFilter.length) {
            const filtered = all.filter(i => window.__artistFilter.includes(i));
            if (filtered.length) return filtered;
        }
        return all;
    }
    function loadItem(item, autoplay = true) {
        if (!item) return;
        const src = item.dataset.src;
        const cover = getItemCover(item);
        const title = getItemTitle(item);
        if (!src) { handleLoadError(item); return; }

        if (!puedeReproducir(item)) {
            avisarSinConexion();
            return;
        }

        getAllItems().forEach(i => i.classList.remove('active'));
        item.classList.add('active');
        currentItem = item;
        if (playerCover) {
            if (cover) playerCover.src = cover;
            else playerCover.removeAttribute('src');
        }
        if (playerTitle) playerTitle.textContent = title;
        if (player) player.classList.add('active');
        audioPlayer.src = src;
        audioPlayer.currentTime = 0;
        updateProgress(0);
        if (currentTimeEl) currentTimeEl.textContent = '0:00';
        if (durationEl) durationEl.textContent = '0:00';
        if (autoplay) audioPlayer.play().catch(err => console.warn('Auto-play falló:', err));
    }
    function handleLoadError() {
        if (isSkipping) return;
        isSkipping = true;
        updateIcon(false); updateProgress(0);
        if (currentTimeEl) currentTimeEl.textContent = '0:00';
        if (durationEl) durationEl.textContent = '0:00';

        if (!hayConexion() && currentItem && !esRecursoLocal(currentItem)) {
            avisarSinConexion();
            isSkipping = false;
            return;
        }

        setTimeout(() => { isSkipping = false; playRandomItem(); }, 300);
    }
    audioPlayer.addEventListener('error', () => handleLoadError());

    function playRandomItem() {
        const items = getCandidateItems();
        if (!items.length) return;
        if (!isShuffleOn()) {
            let startIdx = 0;
            if (currentItem) {
                const idx = items.indexOf(currentItem);
                if (idx !== -1) startIdx = (idx + 1) % items.length;
            }
            loadItem(items[startIdx], true);
            return;
        }
        let candidates = items;
        if (items.length > 1 && currentItem && items.includes(currentItem)) {
            candidates = items.filter(i => i !== currentItem);
        }
        if (!candidates.length) candidates = items;
        const randomItem = candidates[Math.floor(Math.random() * candidates.length)];
        loadItem(randomItem, true);
    }
    function goNextItem() {
        const items = getCandidateItems();
        if (!items.length) return;
        if (isShuffleOn()) { playRandomItem(); return; }
        let idx = items.indexOf(currentItem);
        if (idx === -1) idx = 0;
        loadItem(items[(idx + 1) % items.length], true);
    }
    function goPrevItem() {
        const items = getCandidateItems();
        if (!items.length) return;
        if (isShuffleOn()) { playRandomItem(); return; }
        let idx = items.indexOf(currentItem);
        if (idx === -1) idx = 0;
        loadItem(items[(idx - 1 + items.length) % items.length], true);
    }
    document.addEventListener('omega:next', () => goNextItem());
    document.addEventListener('omega:prev', () => goPrevItem());

    playButton.addEventListener('click', () => {
        if (!currentItem) {
            if (!hayConexion()) { avisarSinConexion(); return; }
            playRandomItem();
            return;
        }
        if (audioPlayer.paused) {
            if (!puedeReproducir(currentItem)) {
                avisarSinConexion();
                return;
            }
            audioPlayer.play().catch(err => console.error('Error:', err));
        } else {
            audioPlayer.pause();
        }
    });
    audioPlayer.addEventListener('play', () => updateIcon(true));
    audioPlayer.addEventListener('pause', () => updateIcon(false));
    audioPlayer.addEventListener('loadedmetadata', () => {
        if (durationEl) durationEl.textContent = formatTime(audioPlayer.duration);
    });
    audioPlayer.addEventListener('timeupdate', () => {
        if (currentTimeEl) currentTimeEl.textContent = formatTime(audioPlayer.currentTime);
        if (audioPlayer.duration > 0) updateProgress((audioPlayer.currentTime / audioPlayer.duration) * 100);
    });
    audioPlayer.addEventListener('ended', async (e) => {
        if (e.defaultPrevented) return;
        const duration = audioPlayer.duration;
        const played = audioPlayer.currentTime;
        const completed = !!duration && isFinite(duration) && played >= (duration - 1.5);
        updateIcon(false); updateProgress(0);
        if (currentTimeEl) currentTimeEl.textContent = '0:00';
        if (completed && currentItem) {
            const titulo = getItemTitle(currentItem);
            const user = firebase.auth().currentUser;
            if (titulo && user && esNuevoOyente(titulo, user.uid)) await registrarOyente(titulo);
            if (titulo && user && typeof window.__guardarEnPlaylist === 'function') await window.__guardarEnPlaylist(titulo);
        }
        playRandomItem();
    });

    progressBar && progressBar.addEventListener('click', (e) => {
        if (!audioPlayer.duration) return;
        const rect = progressBar.getBoundingClientRect();
        const ratio = (e.clientX - rect.left) / rect.width;
        audioPlayer.currentTime = Math.min(1, Math.max(0, ratio)) * audioPlayer.duration;
    });

    playlist.addEventListener('click', (e) => {
        const item = e.target.closest('.playlist-item');
        if (!item) return;
        if (window.__artistFilter && window.__artistFilter.length) {
            if (!window.__artistFilter.includes(item)) clearArtistFilter();
        }
        loadItem(item, true);
    });

    /* CATEGORÍAS / TOP NAV */
    const topNavBtns = document.querySelectorAll('.top-nav-btn');
    topNavBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const cat = btn.dataset.category;
            window.__currentCategory = cat;
            
            topNavBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            const searchInput = document.getElementById('search-input');
            const searchContainer = document.getElementById('search-container');
            if (searchInput) searchInput.value = '';
            if (searchContainer) searchContainer.classList.remove('visible');

            if (typeof window.__applyCategoryFilter === 'function') {
                window.__applyCategoryFilter();
            }
        });
    });

    window.__applyCategoryFilter = function() {
        const pl = document.getElementById('playlist');
        if (pl) pl.scrollTop = 0;

        if (typeof window.__applySearchVisibility === 'function') {
            window.__applySearchVisibility();
        }
        if (typeof window.__buildArtists === 'function') window.__buildArtists();
        if (typeof window.__buildAlbums === 'function') window.__buildAlbums();
        if (typeof window.__buildListenAgain === 'function') window.__buildListenAgain();
        if (typeof window.__buildMaybe === 'function') window.__buildMaybe();
        if (typeof window.__buildTop === 'function') window.__buildTop();
        if (typeof window.__renderRecommendations === 'function') window.__renderRecommendations();
    };

    setTimeout(() => {
        if (typeof window.__applyCategoryFilter === 'function') window.__applyCategoryFilter();
    }, 1000);

    /* BUSCADOR */
    const searchContainer = document.getElementById('search-container');
    const searchInput     = document.getElementById('search-input');

    function applySearchVisibility() {
        const q = (searchInput?.value || '').toLowerCase().trim();
        const items = document.querySelectorAll('.playlist-item');
        const category = window.__currentCategory || 'musica';

        items.forEach(item => {
            if (item.dataset.podcast === '1') {
                item.style.display = 'none';
                return;
            }

            const itemCat = window.__getCategoryOfItem(item);
            if (itemCat !== category) {
                item.style.display = 'none';
                return;
            }

            if (!q) { item.style.display = window.__showAllSongs ? 'flex' : 'none'; return; }
            const title = item.querySelector('.item-title')?.textContent.toLowerCase() || '';
            const subtitle = item.querySelector('.item-subtitle')?.textContent.toLowerCase() || '';
            item.style.display = (title.includes(q) || subtitle.includes(q)) ? 'flex' : 'none';
        });
    }
    window.__applySearchVisibility = applySearchVisibility;

    if (searchInput) {
        searchInput.addEventListener('input', applySearchVisibility);
    }

    /* COMPARTIR (Movido al menú hamburguesa) */
    const shareBtn = document.getElementById('submenu-share-btn');
    const SHARE_URL = 'https://kerimmusic.github.io/DescargarAppOmegaBeats/';
    if (shareBtn) {
        shareBtn.addEventListener('click', (e) => {
            e.preventDefault();
            const sm = document.getElementById('submenu');
            const so = document.getElementById('submenu-overlay');
            if (sm) sm.classList.remove('visible');
            if (so) so.classList.remove('visible');

            const currentTitle = currentItem ? getItemTitle(currentItem) : document.title;
            const shareData = {
                title: 'Omega Beats',
                text: currentTitle ? `Escucha este beat: ${currentTitle}` : 'Escucha Omega Beats',
                url: SHARE_URL
            };
            if (navigator.share) navigator.share(shareData).catch((error) => console.log('Error:', error));
            else {
                const textToCopy = `${shareData.text}\n${SHARE_URL}`;
                navigator.clipboard.writeText(textToCopy).then(() => alert('¡Enlace copiado!'))
                    .catch(err => alert('No se pudo compartir. Copia: ' + SHARE_URL));
            }
        });
    }

    /* MENÚ */
    const menuBtn         = document.getElementById('menu-btn');
    const submenu         = document.getElementById('submenu');
    const submenuOverlay  = document.getElementById('submenu-overlay');
    const closeSubmenuBtn = document.getElementById('close-submenu');

    function openSubmenu() {
        if (!submenu || !submenuOverlay) return;
        submenu.classList.add('visible');
        submenuOverlay.classList.add('visible');
        submenu.setAttribute('aria-hidden', 'false');
    }
    function closeSubmenu() {
        if (!submenu || !submenuOverlay) return;
        submenu.classList.remove('visible');
        submenuOverlay.classList.remove('visible');
        submenu.setAttribute('aria-hidden', 'true');
    }
    if (menuBtn) menuBtn.addEventListener('click', openSubmenu);
    if (closeSubmenuBtn) closeSubmenuBtn.addEventListener('click', closeSubmenu);
    if (submenuOverlay) submenuOverlay.addEventListener('click', closeSubmenu);

    document.querySelectorAll('.submenu-link').forEach(link => {
        link.addEventListener('click', (e) => {
            if (link.id === 'logout-link') return;
            if (link.id === 'mi-playlist-link') return;
            if (link.id === 'stats-link') return;
            if (link.id === 'submenu-share-btn') return;
            closeSubmenu();
        });
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSubmenu(); });

    /* FULLSCREEN PLAYER */
    if (!player || !playerCover || !playerTitle || !playButton) return;

    const fsHTML = `
        <div class="fs-player" id="fs-player" aria-hidden="true">
            <div class="fs-bg" id="fs-bg"></div>
            <div class="fs-top-bar">
                <button class="fs-close" id="fs-close" aria-label="Cerrar">
                    <svg viewBox="0 0 24 24" width="22" height="22" fill="none"
                         stroke="#ffffff" stroke-width="2.4" stroke-linecap="round">
                        <line x1="6" y1="6"  x2="18" y2="18"/>
                        <line x1="18" y1="6" x2="6"  y2="18"/>
                    </svg>
                </button>
            </div>
            <div class="fs-content" id="fs-content">
                <div class="fs-vinyl-wrap" id="fs-vinyl-wrap">
                    <div class="fs-vinyl" id="fs-vinyl">
                        <img class="fs-cover" id="fs-cover" alt="Portada">
                    </div>
                    <span class="fs-spindle"></span>
                </div>
                <h2 class="fs-title" id="fs-title">Título del Beat</h2>
                <div class="fs-actions">
                    <button class="fs-like" id="fs-like" type="button" aria-label="Me gusta">
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"/>
                        </svg>
                        <span>Me Gusta</span>
                    </button>
                </div>
            </div>
        </div>
    `;
    document.body.insertAdjacentHTML('beforeend', fsHTML);

    const fsPlayer = document.getElementById('fs-player');
    const fsBg = document.getElementById('fs-bg');
    const fsContent = document.getElementById('fs-content');
    const fsVinyl = document.getElementById('fs-vinyl');
    const fsCover = document.getElementById('fs-cover');
    const fsTitle = document.getElementById('fs-title');
    const fsClose = document.getElementById('fs-close');

    let lastCoverSrc = '';
    function syncFromMini() {
        const newCover = playerCover.getAttribute('src') || '';
        const newTitle = (playerTitle.textContent || '').trim() || 'Título del Beat';
        if (newCover && newCover !== lastCoverSrc) {
            fsCover.src = newCover;
            fsBg.style.backgroundImage = `url("${newCover}")`;
            lastCoverSrc = newCover;
        } else if (!newCover) {
            fsCover.removeAttribute('src');
            fsBg.style.backgroundImage = '';
            lastCoverSrc = '';
        }
        fsTitle.textContent = newTitle;
    }
    const syncObserver = new MutationObserver(() => syncFromMini());
    syncObserver.observe(playerCover, { attributes: true, attributeFilter: ['src'] });
    syncObserver.observe(playerTitle, { childList: true, characterData: true, subtree: true });

    function updateVinylState() {
        if (audioPlayer.paused) fsVinyl.classList.remove('playing');
        else fsVinyl.classList.add('playing');
    }
    audioPlayer.addEventListener('play', updateVinylState);
    audioPlayer.addEventListener('pause', updateVinylState);
    audioPlayer.addEventListener('ended', updateVinylState);

    function openFullscreen() {
        if (!playlist.querySelector('.playlist-item.active')) playButton.click();
        syncFromMini();
        setTimeout(syncFromMini, 120);
        setTimeout(syncFromMini, 400);
        fsPlayer.classList.add('visible');
        fsPlayer.setAttribute('aria-hidden', 'false');
        updateVinylState();
    }
    function closeFullscreen() {
        fsPlayer.classList.remove('visible');
        fsPlayer.setAttribute('aria-hidden', 'true');
    }
    fsClose && fsClose.addEventListener('click', closeFullscreen);

    function attachGesture(el, onGesture) {
        el.addEventListener('pointerdown', (e) => {
            if (e.pointerType === 'mouse' && e.button !== 0) return;
            if (e.target.closest('button')) return;
            const sx = e.clientX, sy = e.clientY, st = Date.now();
            const target = e.target;
            const pid = e.pointerId;
            function onUp(e2) {
                if (e2.pointerId !== pid) return;
                document.removeEventListener('pointerup', onUp);
                document.removeEventListener('pointercancel', onCancel);
                onGesture({ dx: e2.clientX - sx, dy: e2.clientY - sy, dt: Date.now() - st, target });
            }
            function onCancel(e2) {
                if (e2.pointerId !== pid) return;
                document.removeEventListener('pointerup', onUp);
                document.removeEventListener('pointercancel', onCancel);
            }
            document.addEventListener('pointerup', onUp);
            document.addEventListener('pointercancel', onCancel);
        });
    }

    attachGesture(player, ({ dx, dy, dt, target }) => {
        const absX = Math.abs(dx), absY = Math.abs(dy);
        const onProgress = target && target.closest && target.closest('#progress-bar');
        if (!onProgress && dt < 400 && absX < 12 && absY < 12) { openFullscreen(); return; }
        if (dt > 800) return;
        if (absY > 40 && absY > absX * 1.2 && dy < 0) openFullscreen();
    });

    attachGesture(fsPlayer, ({ dx, dy, dt, target }) => {
        const absX = Math.abs(dx), absY = Math.abs(dy);
        const onVinyl = target && target.closest && target.closest('.fs-vinyl-wrap');
        if (onVinyl && dt < 400 && absX < 12 && absY < 12) { playButton.click(); return; }
        if (dt > 1200) return;
        if (absY > 50 && absY > absX * 1.3) {
            if (dy < 0) goNextItem();
            else goPrevItem();
        }
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && fsPlayer.classList.contains('visible')) closeFullscreen();
    });

    (function initFsTitleArtistLink() {
        if (!fsTitle || !playlist) return;
        fsTitle.style.cursor = 'pointer';
        fsTitle.style.pointerEvents = 'auto';
        fsTitle.setAttribute('role', 'button');
        fsTitle.setAttribute('tabindex', '0');
        const COLLAB_SPLIT = /\s+(?:ft\.?|feat\.?|featuring|con|&)\s+/i;
        function getArtistFromActiveItem() {
            const activeItem = playlist.querySelector('.playlist-item.active');
            if (!activeItem) return '';
            const sub = activeItem.querySelector('.item-subtitle')?.textContent || '';
            const idx = sub.indexOf('·');
            const namePart = (idx === -1 ? sub : sub.slice(0, idx)).trim();
            if (!namePart) return '';
            const first = (namePart.split(COLLAB_SPLIT)[0] || namePart).trim();
            return first || namePart;
        }
        function openArtistFromTitle() {
            const artistName = getArtistFromActiveItem();
            if (!artistName) return;
            if (typeof window.__openArtistProfile !== 'function') return;
            closeFullscreen();
            setTimeout(() => window.__openArtistProfile(artistName), 80);
        }
        fsTitle.addEventListener('click', openArtistFromTitle);
        fsTitle.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openArtistFromTitle(); }
        });
    })();

    (async () => {
        await cargarDocsDeFirebase();
        if (firebase.auth().currentUser) {
            await cargarOyentesDeTodas();
            if (typeof window.__cargarHistorialUsuario === 'function') {
                await window.__cargarHistorialUsuario();
                if (typeof window.__buildListenAgain === 'function') window.__buildListenAgain();
            }
            if (typeof window.__cargarPlaylistsUsuario === 'function') {
                await window.__cargarPlaylistsUsuario();
                if (typeof window.__buildListenAgain === 'function') window.__buildListenAgain();
            }
        }
        if (typeof window.__applySearchVisibility === 'function') window.__applySearchVisibility();
    })();
});

/* ============================================================
   4. GESTOR DE ANUNCIOS (FIREBASE)
   ============================================================ */
(function () {
    'use strict';

    const BEATS_PER_AD  = 6;
    const ADS_PER_CYCLE = 3;
    const SKIP_DELAY    = 5;

    let audioPlayer  = null;
    let originalPlay = null;

    let beatPlayCount     = 0;
    let lastSrc           = '';
    let isAdPlaying       = false;
    let adPlaying         = false;
    let adOnComplete      = null;
    let currentAdMedia    = null;
    let countdownInterval = null;
    let adTimeout         = null;

    let adsCache        = [];
    let adsLoadPromise  = null;
    let dailyViewsCache = {};

    let overlay   = null;
    let adMedia   = null;
    let adSkip    = null;
    let adCounter = null;

    function getTodayKey() {
        const d = new Date();
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return y + '-' + m + '-' + day;
    }

    function normalizeAd(doc) {
        const d = doc.data() || {};
        const repeticionesPorDia = Number(
            d.repeticionesPorDia ?? d.repeticiones_por_dia ?? d.repeticiones ??
            d.vecesPorDia ?? d.limiteDiario ?? d.limite ?? d.veces ?? 0
        ) || 0;
        const duracionDias = Number(
            d.duracionDias ?? d.duracion_dias ?? d.duracion ?? d.duration ?? 0
        ) || 0;
        let fechaInicio = null;
        const rawFecha = d.fechaInicio || d.fecha_inicio || d.inicio || d.startDate ||
                         d.creado || d.createdAt || d.fecha || null;
        if (rawFecha) {
            if (typeof rawFecha.toDate === 'function') fechaInicio = rawFecha.toDate();
            else if (rawFecha instanceof Date) fechaInicio = rawFecha;
            else if (typeof rawFecha === 'number') fechaInicio = new Date(rawFecha);
            else if (typeof rawFecha === 'string') {
                const parsed = new Date(rawFecha);
                if (!isNaN(parsed.getTime())) fechaInicio = parsed;
            } else if (typeof rawFecha === 'object' && typeof rawFecha.seconds === 'number') {
                fechaInicio = new Date(rawFecha.seconds * 1000);
            }
            if (fechaInicio && isNaN(fechaInicio.getTime())) fechaInicio = null;
        }
        return {
            id: doc.id,
            titulo: d.titulo || d.title || d.nombre || 'Anuncio',
            audio: d.audio || d.audioUrl || d.music || d.musica || '',
            imagen: d.imagen || d.imagenUrl || d.image || d.url || d.portada || '',
            video: d.video || d.videoUrl || '',
            vecesPorDia: repeticionesPorDia,
            repeticionesPorDia: repeticionesPorDia,
            duracionDias: duracionDias,
            fechaInicio: fechaInicio,
            activo: d.activo !== false
        };
    }

    async function cargarAnuncios(force) {
        if (!force && adsLoadPromise) return adsLoadPromise;
        adsLoadPromise = (async () => {
            try {
                const snap = await firebase.firestore().collection('anuncios').get();
                adsCache = snap.docs.map(normalizeAd);
                console.log('[ADS] Anuncios cargados:', adsCache.length);
            } catch (e) {
                console.warn('[ADS] Error cargando anuncios:', e);
                adsCache = [];
            }
            return adsCache;
        })();
        return adsLoadPromise;
    }

    async function cargarVistasDelDia() {
        const hoy = getTodayKey();
        try {
            const snap = await firebase.firestore()
                .collection('anuncios_vistas')
                .where('fecha', '==', hoy)
                .get();
            dailyViewsCache = {};
            snap.forEach(doc => {
                const d = doc.data() || {};
                if (d.adId) dailyViewsCache[d.adId] = Number(d.count) || 0;
            });
        } catch (e) {
            console.warn('[ADS] Error cargando vistas:', e);
            dailyViewsCache = {};
        }
    }

    async function incrementarVista(adId) {
        const hoy = getTodayKey();
        const docId = adId + '_' + hoy;
        dailyViewsCache[adId] = (dailyViewsCache[adId] || 0) + 1;
        try {
            const ref = firebase.firestore().collection('anuncios_vistas').doc(docId);
            await ref.set({
                adId: adId,
                fecha: hoy,
                count: firebase.firestore.FieldValue.increment(1),
                actualizado: firebase.firestore.FieldValue.serverTimestamp()
            }, { merge: true });
        } catch (e) {
            console.warn('[ADS] Error incrementando vista:', e);
        }
    }

    function adDisponible(ad) {
        if (!ad || ad.activo === false) return false;
        if (!ad.audio && !ad.video) return false;
        if (ad.duracionDias > 0 && ad.fechaInicio) {
            const MS_POR_DIA = 24 * 60 * 60 * 1000;
            const expiraEn = ad.fechaInicio.getTime() + (ad.duracionDias * MS_POR_DIA);
            if (Date.now() >= expiraEn) return false;
        }
        const limite = ad.repeticionesPorDia || ad.vecesPorDia || 0;
        if (limite > 0) {
            const vistas = dailyViewsCache[ad.id] || 0;
            if (vistas >= limite) return false;
        }
        return true;
    }

    function seleccionarAnuncios(cantidad) {
        const disponibles = adsCache.filter(adDisponible);
        for (let i = disponibles.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [disponibles[i], disponibles[j]] = [disponibles[j], disponibles[i]];
        }
        return disponibles.slice(0, cantidad);
    }

    function ensureOverlay() {
        if (overlay && overlay.isConnected) return;
        overlay = document.createElement('div');
        overlay.id = 'ad-overlay';
        overlay.setAttribute('aria-hidden', 'true');
        overlay.innerHTML =
            '<div class="ad-inner">' +
                '<div class="ad-label">ANUNCIO</div>' +
                '<div class="ad-counter" id="ad-counter"></div>' +
                '<div class="ad-media"></div>' +
                '<button class="ad-skip" type="button" style="display:none;">' +
                    'Saltar anuncio (<span class="ad-countdown">' + SKIP_DELAY + '</span>)' +
                '</button>' +
            '</div>';
        document.body.appendChild(overlay);
        adMedia   = overlay.querySelector('.ad-media');
        adSkip    = overlay.querySelector('.ad-skip');
        adCounter = overlay.querySelector('#ad-counter');
    }

    function cleanupAdMedia() {
        if (countdownInterval) { clearInterval(countdownInterval); countdownInterval = null; }
        if (adTimeout) { clearTimeout(adTimeout); adTimeout = null; }
        if (currentAdMedia) {
            try {
                currentAdMedia.pause();
                currentAdMedia.removeAttribute('src');
                currentAdMedia.load();
            } catch (_) {}
            currentAdMedia = null;
        }
        if (adMedia) adMedia.innerHTML = '';
    }

    function finalizarAnuncio() {
        if (!adPlaying) return;
        adPlaying = false;
        cleanupAdMedia();
        if (overlay) {
            overlay.classList.remove('visible');
            overlay.setAttribute('aria-hidden', 'true');
        }
        const cb = adOnComplete;
        adOnComplete = null;
        if (cb) { try { cb(); } catch (e) { console.warn(e); } }
    }

    function mostrarAnuncio(ad, indexInCycle, totalInCycle, onEnd) {
        ensureOverlay();
        adPlaying = true;
        adOnComplete = onEnd;
        const allowSkip = (indexInCycle === totalInCycle - 1);
        if (adCounter) adCounter.textContent = (indexInCycle + 1) + ' / ' + totalInCycle;
        adMedia.innerHTML = '';
        if (currentAdMedia) {
            try {
                currentAdMedia.pause();
                currentAdMedia.removeAttribute('src');
                currentAdMedia.load();
            } catch (_) {}
            currentAdMedia = null;
        }
        let mediaEl = null;
        if (ad.video) {
            mediaEl = document.createElement('video');
            mediaEl.src = ad.video;
            mediaEl.playsInline = true;
            mediaEl.setAttribute('playsinline', '');
            mediaEl.setAttribute('webkit-playsinline', '');
            mediaEl.preload = 'auto';
            mediaEl.controls = false;
            adMedia.appendChild(mediaEl);
        } else {
            if (ad.imagen) {
                const img = document.createElement('img');
                img.src = ad.imagen;
                img.alt = ad.titulo || 'Anuncio';
                img.className = 'ad-cover';
                adMedia.appendChild(img);
            }
            if (ad.audio) {
                mediaEl = document.createElement('audio');
                mediaEl.src = ad.audio;
                mediaEl.preload = 'auto';
                adMedia.appendChild(mediaEl);
            }
        }
        currentAdMedia = mediaEl;
        overlay.classList.add('visible');
        overlay.setAttribute('aria-hidden', 'false');
        if (allowSkip) {
            adSkip.style.display = '';
            adSkip.disabled = true;
            adSkip.innerHTML = 'Saltar anuncio (<span class="ad-countdown">' + SKIP_DELAY + '</span>)';
            let remaining = SKIP_DELAY;
            if (countdownInterval) clearInterval(countdownInterval);
            countdownInterval = setInterval(() => {
                remaining--;
                const el = adSkip.querySelector('.ad-countdown');
                if (el) el.textContent = Math.max(0, remaining);
                if (remaining <= 0) {
                    clearInterval(countdownInterval);
                    countdownInterval = null;
                    adSkip.disabled = false;
                    adSkip.textContent = 'Saltar anuncio ✕';
                }
            }, 1000);
        } else {
            adSkip.style.display = 'none';
            adSkip.disabled = true;
        }
        incrementarVista(ad.id);
        if (mediaEl) {
            mediaEl.addEventListener('ended', finalizarAnuncio, { once: true });
            mediaEl.addEventListener('error', () => {
                adTimeout = setTimeout(finalizarAnuncio, 900);
            }, { once: true });
            const p = mediaEl.play();
            if (p && p.catch) {
                p.catch(() => {
                    mediaEl.muted = true;
                    const p2 = mediaEl.play();
                    if (p2 && p2.catch) {
                        p2.catch(() => { adTimeout = setTimeout(finalizarAnuncio, 4000); });
                    }
                });
            }
        } else {
            adTimeout = setTimeout(finalizarAnuncio, 4000);
        }
    }

    async function mostrarCicloAnuncios(onComplete) {
        if (isAdPlaying) return;
        isAdPlaying = true;
        try { audioPlayer.pause(); } catch (_) {}
        await cargarAnuncios();
        await cargarVistasDelDia();
        const seleccion = seleccionarAnuncios(ADS_PER_CYCLE);
        if (!seleccion.length) {
            console.log('[ADS] No hay anuncios disponibles');
            isAdPlaying = false;
            if (onComplete) onComplete();
            return;
        }
        let idx = 0;
        function siguiente() {
            if (idx >= seleccion.length) {
                isAdPlaying = false;
                if (overlay) {
                    overlay.classList.remove('visible');
                    overlay.setAttribute('aria-hidden', 'true');
                }
                if (onComplete) onComplete();
                return;
            }
            const ad = seleccion[idx];
            const indexInCycle = idx;
            idx++;
            mostrarAnuncio(ad, indexInCycle, seleccion.length, siguiente);
        }
        siguiente();
    }

    function bindSkip() {
        if (!adSkip) return;
        adSkip.addEventListener('click', function () {
            if (adSkip.disabled) return;
            if (navigator.vibrate) { try { navigator.vibrate(12); } catch (_) {} }
            finalizarAnuncio();
        });
    }

    function init() {
        audioPlayer = document.getElementById('audio-player');
        if (!audioPlayer) { setTimeout(init, 200); return; }
        if (audioPlayer.dataset.adManagerReady === '1') return;
        audioPlayer.dataset.adManagerReady = '1';

        originalPlay = audioPlayer.play.bind(audioPlayer);

        audioPlayer.play = function () {
            if (isAdPlaying) return Promise.resolve();
            if (window.__adsSkipAuto) return originalPlay();
            const src = audioPlayer.src;
            const isNewBeat = src && src !== lastSrc;
            if (isNewBeat) {
                lastSrc = src;
                if (beatPlayCount >= BEATS_PER_AD) {
                    beatPlayCount = 0;
                    mostrarCicloAnuncios(function () {
                        originalPlay().catch(function () {});
                    });
                    return Promise.resolve();
                }
                beatPlayCount++;
            }
            return originalPlay();
        };

        ensureOverlay();
        bindSkip();
        cargarAnuncios().catch(function () {});

        window.__adsApi = {
            mostrarCiclo: function (onComplete) {
                return mostrarCicloAnuncios(onComplete);
            },
            isAdPlaying: function () { return isAdPlaying; },
            setSkipAutoTrigger: function (skip) {
                window.__adsSkipAuto = !!skip;
            }
        };

        document.addEventListener('visibilitychange', function () {
            if (document.visibilityState === 'visible') {
                cargarAnuncios(true).catch(function () {});
                cargarVistasDelDia().catch(function () {});
            }
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();

/* ============================================================
   5. PERFIL DEL ARTISTA
   ============================================================ */
(function () {
    'use strict';
    function initArtistProfile() {
        const profileEl = document.getElementById('artist-profile');
        const apScroll = document.getElementById('ap-scroll');
        const apHeroImg = document.getElementById('ap-hero-img');
        const apArtist = document.getElementById('ap-artist-name');
        const apTotal = document.getElementById('ap-total-plays');
        const apGrid = document.getElementById('ap-grid');
        const apClose = document.getElementById('ap-close');
        const apListen = document.getElementById('ap-listen-btn');
        const playlist = document.getElementById('playlist');
        if (!profileEl || !apGrid || !playlist || typeof normalizeStr !== 'function') return;

        let currentArtist = null;
        let refreshTimer = null;
        let gridObserver = null;
        const COLLAB_SPLIT = /\s+(?:ft\.?|feat\.?|featuring|con|&)\s+/i;

        function getArtistsFromItem(item) {
            const sub = item.querySelector('.item-subtitle')?.textContent || '';
            const idx = sub.indexOf('·');
            const namePart = (idx === -1 ? sub : sub.slice(0, idx)).trim();
            if (!namePart) return [];
            const parts = namePart.split(COLLAB_SPLIT).map(s => s.trim()).filter(Boolean);
            return parts.length ? parts : [namePart];
        }
        function getArtistItems(artistName) {
            const target = normalizeStr(artistName);
            if (!target) return [];
            return Array.from(playlist.querySelectorAll('.playlist-item')).filter(item =>
                getArtistsFromItem(item).some(n => normalizeStr(n) === target)
            );
        }
        function computeTotalPlays(items) {
            let total = 0;
            items.forEach(item => {
                const title = item.querySelector('.item-title')?.textContent.trim() || '';
                total += contarOyentes(title);
            });
            return total;
        }
        function formatNumber(n) {
            try { return (n || 0).toLocaleString('es-MX'); } catch (_) { return String(n || 0); }
        }
        function updatePlayingCard() {
            const active = playlist.querySelector('.playlist-item.active');
            const activeTitle = active ? (active.querySelector('.item-title')?.textContent.trim() || '') : '';
            apGrid.querySelectorAll('.ap-card').forEach(card => {
                if (activeTitle && card.dataset.title === activeTitle) card.classList.add('playing');
                else card.classList.remove('playing');
            });
        }
        function activateArtistMode(artistName) {
            const list = getArtistItems(artistName);
            if (!list.length) return null;
            if (typeof setArtistFilter === 'function') setArtistFilter(list, artistName);
            else { window.__artistFilter = list.slice(); window.__artistFilterName = artistName; }
            return list;
        }
        function renderProfile(artistName) {
            currentArtist = artistName;
            const items = getArtistItems(artistName);
            if (!items.length) return;
            apArtist.textContent = artistName;
            const covers = items.map(i => i.querySelector('.thumbnail img')?.src).filter(Boolean);
            if (covers.length) {
                const chosen = covers[Math.floor(Math.random() * covers.length)];
                apHeroImg.classList.remove('loaded');
                apHeroImg.src = chosen;
                if (apHeroImg.complete) apHeroImg.classList.add('loaded');
                else apHeroImg.onload = () => apHeroImg.classList.add('loaded');
            } else {
                apHeroImg.removeAttribute('src');
                apHeroImg.classList.remove('loaded');
            }
            apTotal.textContent = formatNumber(computeTotalPlays(items));
            apGrid.innerHTML = '';
            items.forEach(item => {
                const cover = item.querySelector('.thumbnail img')?.src || '';
                const title = item.querySelector('.item-title')?.textContent.trim() || '';
                const card = document.createElement('button');
                card.type = 'button';
                card.className = 'ap-card';
                card.dataset.title = title;
                card.setAttribute('aria-label', title);
                if (cover) {
                    const img = document.createElement('img');
                    img.src = cover; img.alt = title; img.loading = 'lazy';
                    card.appendChild(img);
                }
                const t = document.createElement('span');
                t.className = 'ap-card-title';
                t.textContent = title;
                card.appendChild(t);
                card.addEventListener('click', () => {
                    activateArtistMode(artistName);
                    item.click();
                    setTimeout(updatePlayingCard, 60);
                });
                apGrid.appendChild(card);
            });
            apListen.onclick = () => {
                const list = activateArtistMode(artistName);
                if (!list || !list.length) return;
                list[Math.floor(Math.random() * list.length)].click();
                setTimeout(updatePlayingCard, 60);
            };
            if (refreshTimer) clearInterval(refreshTimer);
            refreshTimer = setInterval(() => {
                if (!profileEl.classList.contains('visible') || !currentArtist) return;
                const cur = getArtistItems(currentArtist);
                apTotal.textContent = formatNumber(computeTotalPlays(cur));
            }, 1500);
            if (gridObserver) gridObserver.disconnect();
            gridObserver = new MutationObserver(() => updatePlayingCard());
            gridObserver.observe(playlist, { subtree: true, attributes: true, attributeFilter: ['class'] });
            if (apScroll) apScroll.scrollTop = 0;
            updatePlayingCard();
        }
        function openProfile(artistName) {
            renderProfile(artistName);
            profileEl.classList.add('visible');
            profileEl.setAttribute('aria-hidden', 'false');
        }
        function closeProfile() {
            profileEl.classList.remove('visible');
            profileEl.setAttribute('aria-hidden', 'true');
            currentArtist = null;
            if (refreshTimer) { clearInterval(refreshTimer); refreshTimer = null; }
            if (gridObserver) { gridObserver.disconnect(); gridObserver = null; }
        }
        if (apClose) apClose.addEventListener('click', closeProfile);
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && profileEl.classList.contains('visible')) closeProfile();
        });
        window.__openArtistProfile = openProfile;
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initArtistProfile);
    else initArtistProfile();
})();

/* ============================================================
   6. REPETIR + ALEATORIO
   ============================================================ */
(function () {
    'use strict';
    const REPEAT_KEY = 'omega_repeat_mode_v1';
    const SHUFFLE_KEY = 'omega_shuffle_v1';
    let repeatMode = 'off';
    let shuffleOn = true;
    try {
        const r = localStorage.getItem(REPEAT_KEY);
        if (r === 'off' || r === 'all' || r === 'one') repeatMode = r;
        const s = localStorage.getItem(SHUFFLE_KEY);
        if (s === '0') shuffleOn = false;
        else if (s === '1') shuffleOn = true;
    } catch (_) {}
    window.__omegaShuffleOn = shuffleOn;

    function persist() {
        try {
            localStorage.setItem(REPEAT_KEY, repeatMode);
            localStorage.setItem(SHUFFLE_KEY, shuffleOn ? '1' : '0');
        } catch (_) {}
    }
    const ICON_REPEAT = `
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <polyline points="17 1 21 5 17 9"/>
            <path d="M3 11V9a4 4 0 0 1 4-4h14"/>
            <polyline points="7 23 3 19 7 15"/>
            <path d="M21 13v2a4 4 0 0 1-4 4H3"/>
            <text class="fs-repeat-one-mark" x="12" y="15.3" text-anchor="middle">1</text>
        </svg>`;
    const ICON_SHUFFLE = `
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <polyline points="16 3 21 3 21 8"/>
            <line x1="4" y1="20" x2="21" y2="3"/>
            <polyline points="21 16 21 21 16 21"/>
            <line x1="15" y1="15" x2="21" y2="21"/>
            <line x1="4" y1="4" x2="9" y2="9"/>
        </svg>`;
    let repeatBtn = null, shuffleBtn = null;

    function haptic() { if (navigator.vibrate) { try { navigator.vibrate(12); } catch (_) {} } }
    function toast(msg) {
        let el = document.getElementById('omega-toast');
        if (!el) {
            el = document.createElement('div');
            el.id = 'omega-toast';
            el.setAttribute('role', 'status');
            el.setAttribute('aria-live', 'polite');
            document.body.appendChild(el);
        }
        el.textContent = msg;
        el.classList.remove('visible');
        void el.offsetWidth;
        el.classList.add('visible');
        clearTimeout(el._omegaModeTimer);
        el._omegaModeTimer = setTimeout(() => el.classList.remove('visible'), 1600);
    }
    function updateRepeatUI() {
        if (!repeatBtn) return;
        repeatBtn.classList.toggle('active', repeatMode !== 'off');
        repeatBtn.classList.toggle('mode-one', repeatMode === 'one');
        const aria = repeatMode === 'one' ? 'Repetir 1 canción' : repeatMode === 'all' ? 'Repetir todo' : 'Repetir desactivado';
        repeatBtn.setAttribute('aria-label', aria);
        repeatBtn.setAttribute('title', aria);
    }
    function updateShuffleUI() {
        if (!shuffleBtn) return;
        shuffleBtn.classList.toggle('active', shuffleOn);
        const aria = shuffleOn ? 'Aleatorio activado' : 'Aleatorio desactivado';
        shuffleBtn.setAttribute('aria-label', aria);
        shuffleBtn.setAttribute('title', aria);
        window.__omegaShuffleOn = shuffleOn;
    }
    function applyRepeatToAudio() {
        const audio = document.getElementById('audio-player');
        if (!audio) return;
        try { audio.loop = false; } catch (_) {}
    }
    function onEndedCapture(e) {
        const audio = document.getElementById('audio-player');
        if (!audio || e.target !== audio) return;
        try {
            const activeItem = document.querySelector('.playlist-item.active');
            if (activeItem) {
                const titulo = activeItem.querySelector('.item-title')?.textContent.trim() || '';
                const user = (typeof firebase !== 'undefined' && firebase.auth) ? firebase.auth().currentUser : null;
                if (titulo && user && typeof esNuevoOyente === 'function' && typeof registrarOyente === 'function' && esNuevoOyente(titulo, user.uid)) registrarOyente(titulo);
                if (titulo && user && typeof window.__guardarEnPlaylist === 'function') window.__guardarEnPlaylist(titulo);
            }
        } catch (err) { console.warn('Error registrando oyente:', err); }
        if (repeatMode === 'one') {
            e.stopImmediatePropagation();
            e.stopPropagation();
            try { audio.currentTime = 0; } catch (_) {}
            const p = audio.play();
            if (p && p.catch) p.catch(() => {});
            return;
        }
        if (repeatMode === 'all') {
            e.stopImmediatePropagation();
            e.stopPropagation();
            document.dispatchEvent(new CustomEvent('omega:next'));
            return;
        }
    }
    let started = false;
    function init() {
        const fsActions = document.querySelector('.fs-actions');
        if (!fsActions) return false;
        if (!document.getElementById('fs-repeat')) {
            repeatBtn = document.createElement('button');
            repeatBtn.type = 'button';
            repeatBtn.id = 'fs-repeat';
            repeatBtn.className = 'fs-mode-btn';
            repeatBtn.innerHTML = ICON_REPEAT + '<span class="fs-mode-label">Repetir</span>';
            shuffleBtn = document.createElement('button');
            shuffleBtn.type = 'button';
            shuffleBtn.id = 'fs-shuffle';
            shuffleBtn.className = 'fs-mode-btn';
            shuffleBtn.innerHTML = ICON_SHUFFLE + '<span class="fs-mode-label">Aleatorio</span>';
            fsActions.insertBefore(shuffleBtn, fsActions.firstChild);
            fsActions.insertBefore(repeatBtn, fsActions.firstChild);
        } else {
            repeatBtn = document.getElementById('fs-repeat');
            shuffleBtn = document.getElementById('fs-shuffle');
        }
        repeatBtn.addEventListener('click', () => {
            haptic();
            repeatMode = repeatMode === 'off' ? 'all' : repeatMode === 'all' ? 'one' : 'off';
            persist(); applyRepeatToAudio(); updateRepeatUI();
            toast(repeatMode === 'off' ? 'Repetir: desactivado' : repeatMode === 'all' ? 'Repetir: toda la lista' : 'Repetir: 1 canción');
        });
        shuffleBtn.addEventListener('click', () => {
            haptic();
            shuffleOn = !shuffleOn;
            persist(); updateShuffleUI();
            toast(shuffleOn ? 'Aleatorio: activado' : 'Aleatorio: desactivado');
        });
        updateRepeatUI(); updateShuffleUI(); applyRepeatToAudio();
        document.addEventListener('ended', onEndedCapture, true);
        return true;
    }
    function bootWithRetry(attempt) {
        if (started) return;
        if (init()) { started = true; return; }
        if ((attempt || 0) < 20) setTimeout(() => bootWithRetry((attempt || 0) + 1), 150);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => bootWithRetry(0));
    else bootWithRetry(0);
})();

/* ============================================================
   7. ORGANIZACIÓN POR ÁLBUMES
   ============================================================ */
(function () {
    'use strict';
    let observer = null;
    let reorganizing = false;
    let bootRetries = 0;
    function getItemTitle(item) { return item ? (item.querySelector('.item-title')?.textContent.trim() || '') : ''; }
    function getAlbumFromItem(item) {
        if (!item) return '';
        const el = item.querySelector('.Album');
        return el ? el.textContent.trim() : '';
    }
    function reorganizeGrid() {
        if (reorganizing) return;
        const apGrid = document.getElementById('ap-grid');
        const playlist = document.getElementById('playlist');
        if (!apGrid || !playlist) return;
        const directCards = Array.from(apGrid.children).filter(el => el.classList && el.classList.contains('ap-card'));
        if (!directCards.length) return;
        const itemByTitle = new Map();
        playlist.querySelectorAll('.playlist-item').forEach(it => {
            const t = getItemTitle(it);
            if (t) itemByTitle.set(t, it);
        });
        const albums = new Map();
        const standalones = [];
        directCards.forEach(card => {
            const title = card.dataset.title || '';
            const item = itemByTitle.get(title);
            const albumName = getAlbumFromItem(item);
            if (albumName) {
                if (!albums.has(albumName)) {
                    const cover = item.querySelector('.thumbnail img')?.src || '';
                    albums.set(albumName, { cover, cards: [] });
                }
                albums.get(albumName).cards.push(card);
            } else standalones.push(card);
        });
        if (!albums.size) return;
        reorganizing = true;
        if (observer) observer.disconnect();
        try {
            directCards.forEach(c => c.remove());
            albums.forEach((albumData, albumName) => {
                const albumEl = document.createElement('div');
                albumEl.className = 'ap-album';
                const header = document.createElement('button');
                header.type = 'button';
                header.className = 'ap-album-header';
                header.setAttribute('aria-expanded', 'false');
                header.setAttribute('aria-label', 'Álbum ' + albumName);
                if (albumData.cover) {
                    const img = document.createElement('img');
                    img.src = albumData.cover; img.alt = albumName; img.loading = 'lazy';
                    header.appendChild(img);
                }
                const info = document.createElement('div');
                info.className = 'ap-album-info';
                const label = document.createElement('span');
                label.className = 'ap-album-label';
                label.textContent = 'ÁLBUM';
                info.appendChild(label);
                const titleEl = document.createElement('span');
                titleEl.className = 'ap-album-title';
                titleEl.textContent = albumName;
                info.appendChild(titleEl);
                const countEl = document.createElement('span');
                countEl.className = 'ap-album-count';
                countEl.textContent = albumData.cards.length + ' ' + (albumData.cards.length === 1 ? 'canción' : 'canciones');
                info.appendChild(countEl);
                header.appendChild(info);
                const arrow = document.createElement('span');
                arrow.className = 'ap-album-arrow';
                arrow.textContent = '▶';
                header.appendChild(arrow);
                header.addEventListener('click', () => {
                    const isExpanded = albumEl.classList.toggle('expanded');
                    header.setAttribute('aria-expanded', isExpanded ? 'true' : 'false');
                });
                albumEl.appendChild(header);
                const tracks = document.createElement('div');
                tracks.className = 'ap-album-tracks';
                albumData.cards.forEach(c => tracks.appendChild(c));
                albumEl.appendChild(tracks);
                apGrid.appendChild(albumEl);
            });
            if (standalones.length > 0) {
                const th = document.createElement('div');
                th.className = 'ap-temas-header';
                th.textContent = 'TEMAS';
                apGrid.appendChild(th);
                const tg = document.createElement('div');
                tg.className = 'ap-temas-grid';
                standalones.forEach(c => tg.appendChild(c));
                apGrid.appendChild(tg);
            }
        } finally {
            reorganizing = false;
            if (observer) observer.observe(apGrid, { childList: true });
        }
    }
    function init() {
        const apGrid = document.getElementById('ap-grid');
        if (!apGrid) { if (bootRetries++ < 40) setTimeout(init, 150); return; }
        observer = new MutationObserver(() => {
            if (reorganizing) return;
            const hasDirectCards = Array.from(apGrid.children).some(el => el.classList && el.classList.contains('ap-card'));
            if (hasDirectCards) reorganizeGrid();
        });
        observer.observe(apGrid, { childList: true });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();

/* ============================================================
   8. PORTADA / CATEGORÍAS HOME
   ============================================================ */
(function () {
    'use strict';
    const CAROUSEL_LIMIT = 12;
    const COLLAB_SPLIT = /\s+(?:ft\.?|feat\.?|featuring|con|&)\s+/i;

    function norm(str) {
        if (typeof normalizeStr === 'function') return normalizeStr(str);
        return String(str || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
    }
    function getItemTitle(item) { return item.querySelector('.item-title')?.textContent.trim() || ''; }
    function getItemCover(item) {
        const img = item.querySelector('.thumbnail img');
        return img ? (img.getAttribute('src') || '') : '';
    }
    function getItemArtists(item) {
        const sub = item.querySelector('.item-subtitle')?.textContent || '';
        const idx = sub.indexOf('·');
        const namePart = (idx === -1 ? sub : sub.slice(0, idx)).trim();
        if (!namePart) return [];
        const parts = namePart.split(COLLAB_SPLIT).map(s => s.trim()).filter(Boolean);
        return parts.length ? parts : [namePart];
    }
    function getItemAlbum(item) {
        const el = item.querySelector('.Album');
        return el ? el.textContent.trim() : '';
    }
    function getPlays(item) {
        if (typeof contarOyentes === 'function') return contarOyentes(getItemTitle(item));
        return 0;
    }
    function shuffle(arr) {
        const a = arr.slice();
        for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
    }
    function getAllItems() {
        const pl = document.getElementById('playlist');
        if (!pl) return [];
        const all = Array.from(pl.querySelectorAll('.playlist-item'));
        const category = window.__currentCategory || 'musica';
        return all.filter(item => {
            if (item.dataset.podcast === '1') return false;
            return window.__getCategoryOfItem(item) === category;
        });
    }
    function findItemByTitle(title) {
        const n = norm(title);
        if (!n) return null;
        return getAllItems().find(it => norm(getItemTitle(it)) === n) || null;
    }
    function clearNode(el) { while (el.firstChild) el.removeChild(el.firstChild); }

    function makeSongCard(item) {
        const title = getItemTitle(item);
        const cover = getItemCover(item);
        const sub = item.querySelector('.item-subtitle')?.textContent.trim() || '';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'home-card';
        btn.setAttribute('aria-label', title);
        const thumb = document.createElement('div');
        thumb.className = 'home-card-thumb';
        if (cover) {
            const img = document.createElement('img');
            img.src = cover; img.alt = title; img.loading = 'lazy';
            thumb.appendChild(img);
        }
        btn.appendChild(thumb);
        const t = document.createElement('span');
        t.className = 'home-card-title';
        t.textContent = title;
        btn.appendChild(t);
        if (sub) {
            const s = document.createElement('span');
            s.className = 'home-card-sub';
            s.textContent = sub;
            btn.appendChild(s);
        }
        btn.addEventListener('click', () => item.click());
        return btn;
    }

    function buildArtists() {
        const sec = document.getElementById('sec-artists');
        const carousel = document.getElementById('carousel-artists');
        if (!sec || !carousel) return;
        clearNode(carousel);
        const map = new Map();
        getAllItems().forEach(item => {
            getItemArtists(item).forEach(name => {
                const n = norm(name);
                if (!n || map.has(n)) return;
                map.set(n, { name, cover: getItemCover(item) });
            });
        });
        if (!map.size) { sec.style.display = 'none'; return; }
        sec.style.display = '';
        shuffle(Array.from(map.values())).forEach(({ name, cover }) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'home-card home-card--artist';
            btn.setAttribute('aria-label', name);
            const thumb = document.createElement('div');
            thumb.className = 'home-card-thumb';
            if (cover) {
                const img = document.createElement('img');
                img.src = cover; img.alt = name; img.loading = 'lazy';
                thumb.appendChild(img);
            }
            btn.appendChild(thumb);
            const t = document.createElement('span');
            t.className = 'home-card-title';
            t.textContent = name;
            btn.appendChild(t);
            btn.addEventListener('click', () => {
                if (typeof window.__openArtistProfile === 'function') window.__openArtistProfile(name);
            });
            carousel.appendChild(btn);
        });
    }

    function buildListenAgain() {
        const sec = document.getElementById('sec-listen-again');
        const carousel = document.getElementById('carousel-listen-again');
        if (!sec || !carousel) return;
        clearNode(carousel);
        const playlists = (typeof window.__getPlaylistsCache === 'function') ? window.__getPlaylistsCache() : [];
        if (!playlists.length) { sec.style.display = 'none'; return; }
        sec.style.display = '';
        playlists.slice().reverse().forEach(pl => carousel.appendChild(makePlaylistCard(pl)));
    }

    function makePlaylistCard(playlist) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'home-card home-card--playlist';
        btn.setAttribute('aria-label', playlist.nombre);
        const thumb = document.createElement('div');
        thumb.className = 'home-card-thumb playlist-collage';
        const covers = playlist.canciones.slice(0, 4).map(c => {
            const it = findItemByTitle(c.titulo);
            return it ? getItemCover(it) : '';
        });
        while (covers.length < 4) covers.push('');
        covers.forEach(cover => {
            const cell = document.createElement('div');
            cell.className = 'playlist-collage-cell';
            if (cover) {
                const img = document.createElement('img');
                img.src = cover; img.alt = ''; img.loading = 'lazy';
                cell.appendChild(img);
            }
            thumb.appendChild(cell);
        });
        btn.appendChild(thumb);

        const t = document.createElement('span');
        t.className = 'home-card-title';
        t.textContent = playlist.nombre;
        btn.appendChild(t);

        const s = document.createElement('span');
        s.className = 'home-card-sub';
        const n = playlist.canciones.length;
        s.textContent = n + ' ' + (n === 1 ? 'canción' : 'canciones');
        btn.appendChild(s);

        btn.addEventListener('click', () => {
            if (typeof window.__openPlaylistView === 'function') window.__openPlaylistView(playlist);
        });
        return btn;
    }

    function buildMaybe() {
        const sec = document.getElementById('sec-maybe');
        const carousel = document.getElementById('carousel-maybe');
        if (!sec || !carousel) return;
        clearNode(carousel);
        const scored = getAllItems().map(it => ({ it, plays: getPlays(it) }));
        if (!scored.length) { sec.style.display = 'none'; return; }
        scored.sort((a, b) => a.plays - b.plays);
        const take = Math.max(6, Math.ceil(scored.length / 2));
        const pool = scored.slice(0, take).map(x => x.it);
        const picked = shuffle(pool).slice(0, CAROUSEL_LIMIT);
        if (!picked.length) { sec.style.display = 'none'; return; }
        sec.style.display = '';
        picked.forEach(it => carousel.appendChild(makeSongCard(it)));
    }

    function buildTop() {
        const sec = document.getElementById('sec-top');
        const carousel = document.getElementById('carousel-top');
        if (!sec || !carousel) return;
        clearNode(carousel);
        const pool = getAllItems().filter(it => getPlays(it) > 5);
        const picked = shuffle(pool).slice(0, CAROUSEL_LIMIT);
        if (!picked.length) { sec.style.display = 'none'; return; }
        sec.style.display = '';
        picked.forEach(it => carousel.appendChild(makeSongCard(it)));
    }

    function buildAlbums() {
        const sec = document.getElementById('sec-albums');
        const carousel = document.getElementById('carousel-albums');
        if (!sec || !carousel) return;
        clearNode(carousel);
        const map = new Map();
        getAllItems().forEach(item => {
            const album = getItemAlbum(item);
            if (!album) return;
            const artist = getItemArtists(item)[0] || '';
            const key = norm(album) + '::' + norm(artist);
            if (map.has(key)) return;
            map.set(key, { name: album, cover: getItemCover(item), artist });
        });
        if (!map.size) { sec.style.display = 'none'; return; }
        sec.style.display = '';
        shuffle(Array.from(map.values())).slice(0, CAROUSEL_LIMIT).forEach(alb => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'home-card';
            btn.setAttribute('aria-label', alb.name);
            const thumb = document.createElement('div');
            thumb.className = 'home-card-thumb';
            if (alb.cover) {
                const img = document.createElement('img');
                img.src = alb.cover; img.alt = alb.name; img.loading = 'lazy';
                thumb.appendChild(img);
            }
            btn.appendChild(thumb);
            const t = document.createElement('span');
            t.className = 'home-card-title';
            t.textContent = alb.name;
            btn.appendChild(t);
            if (alb.artist) {
                const s = document.createElement('span');
                s.className = 'home-card-sub';
                s.textContent = alb.artist;
                btn.appendChild(s);
            }
            btn.addEventListener('click', () => {
                if (alb.artist && typeof window.__openArtistProfile === 'function') window.__openArtistProfile(alb.artist);
            });
            carousel.appendChild(btn);
        });
    }

    function buildAll() { buildArtists(); buildListenAgain(); buildMaybe(); buildTop(); buildAlbums(); }

    function initHistoryTracking() {
        const audio = document.getElementById('audio-player');
        const pl = document.getElementById('playlist');
        if (!audio || !pl) return;
        audio.addEventListener('play', () => {
            const active = pl.querySelector('.playlist-item.active');
            if (!active) return;
            const titulo = getItemTitle(active);
            if (titulo && typeof window.__guardarEnHistorial === 'function') window.__guardarEnHistorial(titulo);
        });
        audio.addEventListener('ended', () => {
            setTimeout(() => { buildListenAgain(); buildMaybe(); buildTop(); }, 400);
        });
    }

    function boot() {
        let tries = 0;
        (function loop() {
            tries++;
            const hasItems = getAllItems().length > 0;
            if (hasItems || tries >= 20) { buildAll(); initHistoryTracking(); return; }
            if (tries >= 40) return;
            setTimeout(loop, 200);
        })();
    }
    window.__buildListenAgain = buildListenAgain;
    window.__buildArtists = buildArtists;
    window.__buildAlbums = buildAlbums;
    window.__buildMaybe = buildMaybe;
    window.__buildTop = buildTop;
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
})();

/* ============================================================
   11. BOTÓN "MOSTRAR TODAS LAS CANCIONES"
   ============================================================ */
(function () {
    'use strict';
    function getPlaylist() { return document.getElementById('playlist'); }
    function getSearchInput() { return document.getElementById('search-input'); }
    function apply() {
        if (typeof window.__applySearchVisibility === 'function') { window.__applySearchVisibility(); return; }
        const pl = getPlaylist();
        if (!pl) return;
        pl.querySelectorAll('.playlist-item').forEach(it => {
            it.style.display = window.__showAllSongs ? 'flex' : 'none';
        });
    }
    function init() {
        const btn = document.getElementById('show-all-btn');
        const si = getSearchInput();
        window.__showAllSongs = false;
        apply();
        if (btn) {
            btn.addEventListener('click', () => {
                if (navigator.vibrate) { try { navigator.vibrate(12); } catch (_) {} }
                window.__showAllSongs = true;
                apply();
                btn.setAttribute('hidden', '');
            });
        }
        if (si) si.addEventListener('input', (e) => {
            const q = (e.target.value || '').trim();
            if (!q && !window.__showAllSongs) apply();
        });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();

/* ============================================================
   12. PUENTE ANDROID
   ============================================================ */
(function () {
    'use strict';
    function safeBridge(method) {
        try {
            var args = Array.prototype.slice.call(arguments, 1);
            if (window.AndroidBridge && typeof window.AndroidBridge[method] === 'function') {
                window.AndroidBridge[method].apply(window.AndroidBridge, args);
            }
        } catch (e) { console.warn('AndroidBridge error:', e); }
    }
    function notificarAndroidPlay() { safeBridge('onPlay'); }
    function notificarAndroidPause() { safeBridge('onPause'); }
    function notificarAndroidTrack() {
        var title = (document.getElementById('player-title')?.textContent || '').trim() || 'Kerim Music';
        var activeItem = document.querySelector('.playlist-item.active');
        var artist = 'Reproduciendo';
        var cover = '';
        if (activeItem) {
            var sub = activeItem.querySelector('.item-subtitle')?.textContent || '';
            var idx = sub.indexOf('·');
            artist = (idx === -1 ? sub : sub.slice(0, idx)).trim() || 'Reproduciendo';
            cover = activeItem.querySelector('.thumbnail img')?.src || '';
        }
        safeBridge('onTrackChangeWithCover', title, artist, cover);
    }
    window.notificarAndroidPlay = notificarAndroidPlay;
    window.notificarAndroidPause = notificarAndroidPause;
    window.notificarAndroidTrack = notificarAndroidTrack;
    function init() {
        var audioPlayer = document.getElementById('audio-player');
        if (!audioPlayer) return;
        audioPlayer.addEventListener('play', function () {
            notificarAndroidPlay();
            setTimeout(notificarAndroidTrack, 150);
        });
        audioPlayer.addEventListener('pause', notificarAndroidPause);
        audioPlayer.addEventListener('loadedmetadata', function () { setTimeout(notificarAndroidTrack, 100); });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
    window.nextTrack = function () { document.dispatchEvent(new CustomEvent('omega:next')); };
    window.prevTrack = function () { document.dispatchEvent(new CustomEvent('omega:prev')); };
})();

/* ============================================================
   13. CARGAR CANCIONES SUBIDAS POR USUARIOS
   ============================================================ */
(function () {
    'use strict';
    function init() {
        if (typeof firebase === 'undefined' || !firebase.firestore) { setTimeout(init, 300); return; }
        const db = firebase.firestore();
        const playlist = document.getElementById('playlist');
        if (!playlist) return;
        db.collection('canciones_usuarios')
          .orderBy('fecha', 'desc')
          .onSnapshot((snap) => {
            playlist.querySelectorAll('.playlist-item[data-user-upload="1"]').forEach(el => el.remove());
            const frag = document.createDocumentFragment();
            snap.forEach(doc => {
                const d = doc.data();
                if (!d.audioUrl || !d.titulo) return;
                const div = document.createElement('div');
                div.className = 'playlist-item';
                div.dataset.src = d.audioUrl;
                div.dataset.userUpload = '1';
                div.dataset.title = d.titulo;
                if (d.album) div.dataset.album = d.album;
                const cover = d.imagenUrl || 'https://via.placeholder.com/60/1a1a1a/666?text=%E2%99%AA';
                const artista = d.artista || 'Artista';
                const albumHTML = d.album ? `<span class="Album">${d.album}</span>` : '';
                div.innerHTML = `
                    <div class="thumbnail">
                        <img src="${cover}" alt="Portada" loading="lazy">
                    </div>
                    <div class="item-info">
                        <span class="item-title">${d.titulo}</span>
                        <span class="item-subtitle">${artista} · Subido</span>
                        ${albumHTML}
                    </div>
                `;
                frag.appendChild(div);
            });
            const homeView = playlist.querySelector('#home-view');
            if (homeView) playlist.insertBefore(frag, homeView.nextSibling);
            else playlist.insertBefore(frag, playlist.firstChild);
            if (typeof window.__buildListenAgain === 'function') window.__buildListenAgain();
            if (typeof window.__buildArtists === 'function') { try { window.__buildArtists(); } catch (_) {} }
            if (typeof window.__buildAlbums === 'function') { try { window.__buildAlbums(); } catch (_) {} }
            if (typeof window.__applySearchVisibility === 'function') window.__applySearchVisibility();
          }, (err) => { console.warn('⚠️ No se pudieron cargar canciones:', err); });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();

/* ============================================================
   14. INTEGRACIÓN CON "SUBIR MÚSICA"
   ============================================================ */
(function () {
    'use strict';
    const PLACEHOLDER_COVER = 'https://via.placeholder.com/60/1a1a1a/666?text=%E2%99%AA';
    const UPLOAD_FLAG = '1';
    let unsubscribeUploads = null;

    function localEscape(str) {
        return String(str == null ? '' : str).replace(/[&<>"']/g, c => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        }[c]));
    }
    function getPlaylistEl() { return document.getElementById('playlist'); }
    function removeUploadedItems() {
        const pl = getPlaylistEl();
        if (!pl) return;
        pl.querySelectorAll('.playlist-item[data-uploaded="' + UPLOAD_FLAG + '"]').forEach(el => el.remove());
    }
    function buildUploadedItem(data) {
        if (!data || !data.audioUrl || !data.titulo) return null;
        const div = document.createElement('div');
        div.className = 'playlist-item';
        div.dataset.src = data.audioUrl;
        div.dataset.uploaded = UPLOAD_FLAG;
        if (data.album) div.dataset.album = data.album;
        div.dataset.title = data.titulo;
        const cover = data.imagenUrl || PLACEHOLDER_COVER;
        const artista = data.artista || 'Artista';
        const albumHTML = data.album ? '<span class="Album">' + localEscape(data.album) + '</span>' : '';
        div.innerHTML =
            '<div class="thumbnail">' +
                '<img src="' + localEscape(cover) + '" alt="Portada" loading="lazy" ' +
                     'onerror="this.onerror=null;this.src=\'' + PLACEHOLDER_COVER + '\'">' +
            '</div>' +
            '<div class="item-info">' +
                '<span class="item-title">' + localEscape(data.titulo) + '</span>' +
                '<span class="item-subtitle">' + localEscape(artista) + ' · Subido</span>' +
                albumHTML +
            '</div>';
        return div;
    }
    function renderUploaded(canciones) {
        const pl = getPlaylistEl();
        if (!pl) return;
        removeUploadedItems();
        const ordenadas = canciones.slice().sort((a, b) => {
            const fa = a.fecha && typeof a.fecha.seconds === 'number' ? a.fecha.seconds : 0;
            const fb = b.fecha && typeof b.fecha.seconds === 'number' ? b.fecha.seconds : 0;
            return fb - fa;
        });
        const frag = document.createDocumentFragment();
        ordenadas.forEach(c => {
            const el = buildUploadedItem(c);
            if (el) frag.appendChild(el);
        });
        const homeView = pl.querySelector('#home-view');
        if (homeView) pl.insertBefore(frag, homeView.nextSibling);
        else pl.insertBefore(frag, pl.firstChild);
        if (typeof window.__buildListenAgain === 'function') { try { window.__buildListenAgain(); } catch (_) {} }
        if (typeof window.__buildArtists === 'function') { try { window.__buildArtists(); } catch (_) {} }
        if (typeof window.__buildAlbums === 'function') { try { window.__buildAlbums(); } catch (_) {} }
        if (typeof window.__applySearchVisibility === 'function') { try { window.__applySearchVisibility(); } catch (_) {} }
    }
    function listenUploads(uid) {
        if (unsubscribeUploads) { unsubscribeUploads(); unsubscribeUploads = null; }
        removeUploadedItems();
        const db = firebase.firestore();
        const ref = db.collectionGroup('canciones');
        unsubscribeUploads = ref.onSnapshot((snap) => {
            const lista = [];
            snap.forEach(docSnap => {
                const d = docSnap.data() || {};
                if (!d.audioUrl || !d.titulo) return;
                if (d.origen && d.origen !== 'dropbox') return;
                lista.push({
                    id: docSnap.id, titulo: d.titulo, artista: d.artista || '',
                    audioUrl: d.audioUrl, imagenUrl: d.imagenUrl || '',
                    album: d.album || '', fecha: d.fecha || null, uid: d.uid || ''
                });
            });
            renderUploaded(lista);
        }, (err) => { console.warn('⚠️ No se pudieron leer canciones subidas:', err); });
    }
    function stopListening() {
        if (unsubscribeUploads) { unsubscribeUploads(); unsubscribeUploads = null; }
        removeUploadedItems();
    }
    function init() {
        if (typeof firebase === 'undefined' || !firebase.firestore || !firebase.auth) { setTimeout(init, 300); return; }
        const auth = firebase.auth();
        auth.onAuthStateChanged((user) => {
            if (user) listenUploads(user.uid);
            else stopListening();
        });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();

/* ============================================================
   15. OYENTES AUTOMÁTICOS
   ============================================================ */
(function () {
    'use strict';
    function getTitle(item) { return item.querySelector('.item-title')?.textContent.trim() || ''; }
    async function initItemListeners(item) {
        if (!item || item.dataset.oyentesReady === '1') return;
        const titulo = getTitle(item);
        if (!titulo) return;
        item.dataset.oyentesReady = '1';
        try {
            await cargarOyentesCancion(titulo);
            pintarReproducciones(item, contarOyentes(titulo));
        } catch (e) { item.dataset.oyentesReady = '0'; }
    }
    function processItem(item) {
        if (!item || item.nodeType !== 1) return;
        if (!item.classList || !item.classList.contains('playlist-item')) return;
        const titulo = getTitle(item);
        if (!titulo) { setTimeout(() => processItem(item), 120); return; }
        initItemListeners(item);
    }
    function init() {
        const playlist = document.getElementById('playlist');
        if (!playlist) { setTimeout(init, 300); return; }
        playlist.querySelectorAll('.playlist-item').forEach(processItem);
        const observer = new MutationObserver((mutations) => {
            mutations.forEach(m => {
                m.addedNodes.forEach(node => {
                    if (node.nodeType !== 1) return;
                    if (node.classList && node.classList.contains('playlist-item')) processItem(node);
                    else if (node.querySelectorAll) node.querySelectorAll('.playlist-item').forEach(processItem);
                });
            });
        });
        observer.observe(playlist, { childList: true, subtree: true });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();

/* ============================================================
   16. CERRAR SESIÓN
   ============================================================ */
(function () {
    'use strict';
    function init() {
        const logoutLink = document.getElementById('logout-link');
        if (!logoutLink) return;
        if (logoutLink.dataset.logoutReady === '1') return;
        logoutLink.dataset.logoutReady = '1';
        logoutLink.addEventListener('click', async (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (logoutLink.dataset.loggingOut === '1') return;
            logoutLink.dataset.loggingOut = '1';
            const originalText = logoutLink.textContent;
            logoutLink.textContent = 'Cerrando sesión…';
            logoutLink.style.pointerEvents = 'none';
            logoutLink.style.opacity = '0.6';
            try {
                if (navigator.vibrate) { try { navigator.vibrate(12); } catch (_) {} }
                if (typeof firebase === 'undefined' || !firebase.auth) throw new Error('Firebase no disponible');

                if (typeof window.__sincronizarStatsAntesDeSalir === 'function') {
                    try { await window.__sincronizarStatsAntesDeSalir(); }
                    catch (e) { console.warn('[STATS] sync pre-logout falló:', e); }
                }

                await firebase.auth().signOut();
                const submenu = document.getElementById('submenu');
                const overlay = document.getElementById('submenu-overlay');
                if (submenu) submenu.classList.remove('visible');
                if (overlay) overlay.classList.remove('visible');
                const searchInput = document.getElementById('search-input');
                const searchContainer = document.getElementById('search-container');
                if (searchInput) searchInput.value = '';
                if (searchContainer) searchContainer.classList.remove('visible');
            } catch (err) { alert('No se pudo cerrar sesión.'); }
            finally {
                logoutLink.textContent = originalText;
                logoutLink.style.pointerEvents = '';
                logoutLink.style.opacity = '';
                delete logoutLink.dataset.loggingOut;
            }
        });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();

/* ============================================================
   17. BUSCADOR TIPO SPOTIFY
   ============================================================ */
(function () {
    'use strict';
    const COLLAB_SPLIT = /\s+(?:ft\.?|feat\.?|featuring|con|&)\s+/i;
    function norm(s) {
        return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
    }
    function getItemTitle(item) { return item.querySelector('.item-title')?.textContent.trim() || ''; }
    function getItemSubtitle(item) { return item.querySelector('.item-subtitle')?.textContent.trim() || ''; }
    function getItemArtists(item) {
        const sub = getItemSubtitle(item);
        const idx = sub.indexOf('·');
        const namePart = (idx === -1 ? sub : sub.slice(0, idx)).trim();
        if (!namePart) return [];
        const parts = namePart.split(COLLAB_SPLIT).map(s => s.trim()).filter(Boolean);
        return parts.length ? parts : [namePart];
    }
    function getItemAlbum(item) {
        const el = item.querySelector('.Album');
        return el ? el.textContent.trim() : '';
    }
    function getItemCover(item) { return item.querySelector('.thumbnail img')?.src || ''; }

    let searchResultsEl = null, searchInputEl = null, searchContainerEl = null, playlistEl = null, debounceTimer = null;

    function ensureResultsContainer() {
        if (searchResultsEl && searchResultsEl.isConnected) return searchResultsEl;
        if (!playlistEl) return null;
        searchResultsEl = document.getElementById('search-results');
        if (!searchResultsEl) {
            searchResultsEl = document.createElement('div');
            searchResultsEl.id = 'search-results';
            searchResultsEl.className = 'search-results';
            searchResultsEl.style.display = 'none';
            playlistEl.appendChild(searchResultsEl);
        }
        return searchResultsEl;
    }
    function hideAllItems() {
        if (!playlistEl) return;
        const homeView = document.getElementById('home-view');
        if (homeView) homeView.style.display = 'none';
        playlistEl.querySelectorAll('.playlist-item').forEach(it => { it.style.display = 'none'; });
    }
    function restoreNormalView() {
        if (!playlistEl) return;
        const homeView = document.getElementById('home-view');
        if (homeView) homeView.style.display = '';
        const showAll = window.__showAllSongs === true;
        playlistEl.querySelectorAll('.playlist-item').forEach(it => {
            it.style.display = showAll ? 'flex' : 'none';
        });
    }
    function clearResults() {
        if (!searchResultsEl) return;
        searchResultsEl.innerHTML = '';
        searchResultsEl.style.display = 'none';
    }
    function buildSongRow(item) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'search-row';
        const thumb = document.createElement('div');
        thumb.className = 'search-row-thumb';
        const cover = getItemCover(item);
        if (cover) {
            const img = document.createElement('img');
            img.src = cover; img.alt = getItemTitle(item); img.loading = 'lazy';
            thumb.appendChild(img);
        }
        btn.appendChild(thumb);
        const info = document.createElement('div');
        info.className = 'search-row-info';
        const title = document.createElement('span');
        title.className = 'search-row-title';
        title.textContent = getItemTitle(item);
        info.appendChild(title);
        const sub = document.createElement('span');
        sub.className = 'search-row-sub';
        sub.textContent = getItemSubtitle(item);
        info.appendChild(sub);
        btn.appendChild(info);
        const play = document.createElement('span');
        play.className = 'search-row-play';
        play.textContent = '▶';
        btn.appendChild(play);
        btn.addEventListener('click', () => closeSearchAndPlay(item));
        return btn;
    }
    function buildArtistCard(artist) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'search-card search-card--artist';
        const thumb = document.createElement('div');
        thumb.className = 'search-card-thumb search-card-thumb--round';
        if (artist.cover) {
            const img = document.createElement('img');
            img.src = artist.cover; img.alt = artist.name; img.loading = 'lazy';
            thumb.appendChild(img);
        }
        btn.appendChild(thumb);
        const name = document.createElement('span');
        name.className = 'search-card-title';
        name.textContent = artist.name;
        btn.appendChild(name);
        const label = document.createElement('span');
        label.className = 'search-card-sub';
        label.textContent = 'Artista';
        btn.appendChild(label);
        btn.addEventListener('click', () => {
            closeSearch();
            if (typeof window.__openArtistProfile === 'function') window.__openArtistProfile(artist.name);
        });
        return btn;
    }
    function buildAlbumCard(album) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'search-card';
        const thumb = document.createElement('div');
        thumb.className = 'search-card-thumb';
        if (album.cover) {
            const img = document.createElement('img');
            img.src = album.cover; img.alt = album.name; img.loading = 'lazy';
            thumb.appendChild(img);
        }
        btn.appendChild(thumb);
        const name = document.createElement('span');
        name.className = 'search-card-title';
        name.textContent = album.name;
        btn.appendChild(name);
        if (album.artist) {
            const sub = document.createElement('span');
            sub.className = 'search-card-sub';
            sub.textContent = album.artist;
            btn.appendChild(sub);
        }
        btn.addEventListener('click', () => {
            closeSearch();
            if (album.artist && typeof window.__openArtistProfile === 'function') window.__openArtistProfile(album.artist);
            else if (album.items[0]) album.items[0].click();
        });
        return btn;
    }
    function buildSection(title) {
        const sec = document.createElement('section');
        sec.className = 'search-section';
        const h = document.createElement('h3');
        h.className = 'search-section-title';
        h.textContent = title;
        sec.appendChild(h);
        return sec;
    }
    function renderResults(query) {
        ensureResultsContainer();
        if (!searchResultsEl) return;
        const q = norm(query);
        if (!q) { clearResults(); restoreNormalView(); return; }
        const allItems = Array.from(playlistEl.querySelectorAll('.playlist-item'));
        const songs = [];
        const artistsMap = new Map();
        const albumsMap = new Map();
        allItems.forEach(item => {
            if (item.dataset.podcast === '1') return;
            if (window.__getCategoryOfItem(item) !== window.__currentCategory) return;

            const title = getItemTitle(item);
            const albumName = getItemAlbum(item);
            const artists = getItemArtists(item);
            const cover = getItemCover(item);
            if (norm(title).includes(q)) songs.push(item);
            artists.forEach(a => {
                const nA = norm(a);
                if (!nA.includes(q)) return;
                if (!artistsMap.has(nA)) artistsMap.set(nA, { name: a, cover });
            });
            if (albumName) {
                const nAl = norm(albumName);
                if (nAl.includes(q)) {
                    const key = nAl + '::' + (artists[0] ? norm(artists[0]) : '');
                    if (!albumsMap.has(key)) albumsMap.set(key, { name: albumName, cover, artist: artists[0] || '', items: [item] });
                    else albumsMap.get(key).items.push(item);
                }
            }
        });
        hideAllItems();
        searchResultsEl.innerHTML = '';
        searchResultsEl.style.display = '';
        if (songs.length) {
            const sec = buildSection('Canciones');
            songs.slice(0, 30).forEach(it => sec.appendChild(buildSongRow(it)));
            searchResultsEl.appendChild(sec);
        }
        if (artistsMap.size) {
            const sec = buildSection('Artistas');
            const grid = document.createElement('div');
            grid.className = 'search-grid search-grid--artists';
            Array.from(artistsMap.values()).slice(0, 12).forEach(a => grid.appendChild(buildArtistCard(a)));
            sec.appendChild(grid);
            searchResultsEl.appendChild(sec);
        }
        if (albumsMap.size) {
            const sec = buildSection('Álbumes');
            const grid = document.createElement('div');
            grid.className = 'search-grid';
            Array.from(albumsMap.values()).slice(0, 12).forEach(a => grid.appendChild(buildAlbumCard(a)));
            sec.appendChild(grid);
            searchResultsEl.appendChild(sec);
        }
        if (!songs.length && !artistsMap.size && !albumsMap.size) {
            const empty = document.createElement('div');
            empty.className = 'search-empty';
            empty.textContent = 'Sin resultados para "' + query + '"';
            searchResultsEl.appendChild(empty);
        }
    }
    function closeSearch() {
        if (searchInputEl) searchInputEl.value = '';
        clearResults();
        restoreNormalView();
        if (searchContainerEl) searchContainerEl.classList.remove('visible');
    }
    function closeSearchAndPlay(item) {
        if (searchInputEl) searchInputEl.value = '';
        clearResults();
        restoreNormalView();
        if (searchContainerEl) searchContainerEl.classList.remove('visible');
        if (item && typeof item.click === 'function') item.click();
    }
    function init() {
        searchInputEl = document.getElementById('search-input');
        searchContainerEl = document.getElementById('search-container');
        playlistEl = document.getElementById('playlist');
        if (!searchInputEl || !playlistEl) { setTimeout(init, 300); return; }
        ensureResultsContainer();
        searchInputEl.addEventListener('input', () => {
            if (debounceTimer) clearTimeout(debounceTimer);
            debounceTimer = setTimeout(() => {
                const q = (searchInputEl.value || '').trim();
                renderResults(q);
            }, 180);
        });
        searchInputEl.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') closeSearch();
        });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();

/* ============================================================
   18. SISTEMA DE MONEDAS 🪙 - OmegaBeats
   Módulo 100% aislado. No modifica código existente.
   ============================================================ */
(function () {
    'use strict';

    /* ---------- CONFIGURACIÓN ---------- */
    const CONFIG = {
        MONEDAS_POR_CANCION: 1,
        MIN_SEGUNDOS_ESCUCHA: 30,
        PORCENTAJE_MINIMO: 0.85,
        COOLDOWN_MISMA_CANCION_MS: 60 * 1000,
        MAX_MONEDAS_POR_HORA: 60,
        CANJE_ACTIVO: false
    };

    const COLECCION = 'monedas_usuarios';
    const SUBCOL_HISTORIAL = 'historial_monedas';

    /* ---------- ESTADO ---------- */
    let monedasActuales = 0;
    let monedasCargadas = false;
    let userActual = null;
    let docRefActual = null;
    let ultimaCancionRecompensada = {};
    let historialSesion = [];
    let procesando = false;
    let badgeEl = null;
    let listenerActivo = false;
    let authHookActivo = false;

    /* ---------- UTILIDADES ---------- */
    function normalizar(str) {
        return String(str || '')
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-z0-9]/g, '');
    }

    function log() {
        try {
            const args = Array.prototype.slice.call(arguments);
            console.log.apply(console, ['%c[🪙 MONEDAS]', 'color:#FFD700;font-weight:bold;'].concat(args));
        } catch (_) {}
    }

    function warn() {
        try {
            const args = Array.prototype.slice.call(arguments);
            console.warn.apply(console, ['%c[🪙 MONEDAS]', 'color:#FFA500;font-weight:bold;'].concat(args));
        } catch (_) {}
    }

    /* ---------- INYECCIÓN DE ESTILOS ---------- */
    function inyectarEstilos() {
        if (document.getElementById('monedas-styles')) return;
        const style = document.createElement('style');
        style.id = 'monedas-styles';
        style.textContent = [
            '#monedas-badge {',
            '    position: fixed;',
            '    top: 70px;',
            '    right: 12px;',
            '    z-index: 9998;',
            '    display: inline-flex;',
            '    align-items: center;',
            '    gap: 6px;',
            '    padding: 6px 12px;',
            '    background: linear-gradient(135deg, #1a1a1a, #2a2a2a);',
            '    border: 1.5px solid #FFD700;',
            '    border-radius: 999px;',
            '    box-shadow: 0 4px 14px rgba(255, 215, 0, 0.35);',
            '    color: #FFD700;',
            '    font-family: system-ui, -apple-system, sans-serif;',
            '    font-size: 14px;',
            '    font-weight: 700;',
            '    pointer-events: none;',
            '    user-select: none;',
            '    -webkit-user-select: none;',
            '    opacity: 0;',
            '    transform: translateY(-8px);',
            '    transition: opacity .35s ease, transform .35s ease;',
            '}',
            '#monedas-badge.visible {',
            '    opacity: 1;',
            '    transform: translateY(0);',
            '}',
            '#monedas-badge .monedas-badge-icon {',
            '    font-size: 16px;',
            '    filter: drop-shadow(0 0 4px rgba(255,215,0,.6));',
            '}',
            '#monedas-badge .monedas-badge-count {',
            '    min-width: 14px;',
            '    text-align: center;',
            '}',
            '#monedas-badge.pulse {',
            '    animation: monedasPulse 0.7s ease;',
            '}',
            '@keyframes monedasPulse {',
            '    0%   { transform: scale(1); }',
            '    35%  { transform: scale(1.28); box-shadow: 0 0 22px rgba(255,215,0,.95); }',
            '    100% { transform: scale(1); }',
            '}',
            '#monedas-toast {',
            '    position: fixed;',
            '    bottom: 100px;',
            '    left: 50%;',
            '    transform: translateX(-50%) translateY(20px);',
            '    z-index: 9999;',
            '    padding: 10px 18px;',
            '    background: linear-gradient(135deg, #FFD700, #FFA500);',
            '    color: #1a1a1a;',
            '    font-family: system-ui, sans-serif;',
            '    font-size: 14px;',
            '    font-weight: 800;',
            '    border-radius: 999px;',
            '    box-shadow: 0 8px 24px rgba(255, 215, 0, 0.5);',
            '    opacity: 0;',
            '    pointer-events: none;',
            '    transition: opacity .35s ease, transform .35s ease;',
            '    white-space: nowrap;',
            '}',
            '#monedas-toast.visible {',
            '    opacity: 1;',
            '    transform: translateX(-50%) translateY(0);',
            '}'
        ].join('\n');
        document.head.appendChild(style);
    }

    /* ---------- UI: BADGE FLOTANTE ---------- */
    function crearBadge() {
        if (badgeEl && badgeEl.isConnected) return badgeEl;

        inyectarEstilos();

        badgeEl = document.createElement('div');
        badgeEl.id = 'monedas-badge';
        badgeEl.setAttribute('aria-label', 'Monedas disponibles');
        badgeEl.innerHTML =
            '<span class="monedas-badge-icon" aria-hidden="true">🪙</span>' +
            '<span class="monedas-badge-count" id="monedas-badge-count">0</span>';

        document.body.appendChild(badgeEl);
        return badgeEl;
    }

    function mostrarBadge() {
        const el = crearBadge();
        if (el) el.classList.add('visible');
    }

    function actualizarBadge(animar) {
        const el = crearBadge();
        if (!el) return;
        const countEl = el.querySelector('#monedas-badge-count');
        if (countEl) countEl.textContent = String(monedasActuales);
        if (animar) {
            el.classList.remove('pulse');
            void el.offsetWidth;
            el.classList.add('pulse');
        }
        mostrarBadge();
    }

    let _toastTimer = null;
    function mostrarToast(texto) {
        let toast = document.getElementById('monedas-toast');
        if (!toast) {
            toast = document.createElement('div');
            toast.id = 'monedas-toast';
            document.body.appendChild(toast);
        }
        toast.textContent = texto;
        toast.classList.remove('visible');
        void toast.offsetWidth;
        toast.classList.add('visible');
        if (_toastTimer) clearTimeout(_toastTimer);
        _toastTimer = setTimeout(function () {
            toast.classList.remove('visible');
        }, 2200);
    }

    /* ---------- PERSISTENCIA EN FIRESTORE ---------- */
    async function cargarMonedas(user) {
        if (!user || !user.uid) return;
        try {
            const ref = firebase.firestore().collection(COLECCION).doc(user.uid);
            docRefActual = ref;
            const snap = await ref.get();

            if (snap.exists) {
                const data = snap.data() || {};
                monedasActuales = Number(data.monedas) || 0;

                const recientes = data.recientes || {};
                const ahora = Date.now();
                for (const key in recientes) {
                    if (!Object.prototype.hasOwnProperty.call(recientes, key)) continue;
                    const ts = recientes[key];
                    let ms = 0;
                    if (ts && typeof ts.toMillis === 'function') {
                        ms = ts.toMillis();
                    } else if (typeof ts === 'number') {
                        ms = ts;
                    }
                    if (ms && (ahora - ms) < CONFIG.COOLDOWN_MISMA_CANCION_MS * 2) {
                        ultimaCancionRecompensada[key] = ms;
                    }
                }
            } else {
                await ref.set({
                    monedas: 0,
                    creado: firebase.firestore.FieldValue.serverTimestamp(),
                    email: user.email || '',
                    nombre: user.displayName || ''
                }, { merge: true });
                monedasActuales = 0;
            }

            monedasCargadas = true;
            log('Monedas cargadas:', monedasActuales);
            actualizarBadge(false);
        } catch (e) {
            warn('Error cargando monedas:', e);
        }
    }

    async function otorgarMoneda(tituloCancion, srcCancion) {
        if (!userActual || !docRefActual) return;
        if (procesando) return;
        procesando = true;

        try {
            const key = normalizar(tituloCancion);
            if (!key) {
                procesando = false;
                return;
            }

            const ahora = Date.now();

            /* --- ANTI-FRAUDE 1: cooldown misma canción (memoria) --- */
            if (ultimaCancionRecompensada[key]) {
                const diff = ahora - ultimaCancionRecompensada[key];
                if (diff < CONFIG.COOLDOWN_MISMA_CANCION_MS) {
                    warn('Cooldown activo para:', tituloCancion);
                    procesando = false;
                    return;
                }
            }

            /* --- ANTI-FRAUDE 2: tope por hora --- */
            const haceUnaHora = ahora - 60 * 60 * 1000;
            historialSesion = historialSesion.filter(function (t) { return t > haceUnaHora; });
            if (historialSesion.length >= CONFIG.MAX_MONEDAS_POR_HORA) {
                warn('Tope por hora alcanzado');
                procesando = false;
                return;
            }

            /* --- ANTI-FRAUDE 3: verificar en Firestore --- */
            const snap = await docRefActual.get();
            if (snap.exists) {
                const data = snap.data() || {};
                const recientes = data.recientes || {};
                if (recientes[key]) {
                    let ms = 0;
                    if (typeof recientes[key].toMillis === 'function') {
                        ms = recientes[key].toMillis();
                    } else if (typeof recientes[key] === 'number') {
                        ms = recientes[key];
                    }
                    if (ms && (ahora - ms) < CONFIG.COOLDOWN_MISMA_CANCION_MS) {
                        warn('Firestore bloquea duplicado:', tituloCancion);
                        procesando = false;
                        return;
                    }
                }
            }

            /* --- ACREDITAR MONEDA (transacción atómica) --- */
            await firebase.firestore().runTransaction(async function (tx) {
                const docSnap = await tx.get(docRefActual);
                const data = docSnap.exists ? (docSnap.data() || {}) : {};
                const monedasPrev = Number(data.monedas) || 0;
                const recientesPrev = data.recientes || {};

                const nuevoSaldo = monedasPrev + CONFIG.MONEDAS_POR_CANCION;
                const nuevosRecientes = {};

                const limite = ahora - CONFIG.COOLDOWN_MISMA_CANCION_MS * 2;
                for (const k in recientesPrev) {
                    if (!Object.prototype.hasOwnProperty.call(recientesPrev, k)) continue;
                    const ts = recientesPrev[k];
                    let ms = 0;
                    if (ts && typeof ts.toMillis === 'function') ms = ts.toMillis();
                    else if (typeof ts === 'number') ms = ts;
                    if (ms >= limite) nuevosRecientes[k] = ts;
                }
                nuevosRecientes[key] = firebase.firestore.Timestamp.fromMillis(ahora);

                tx.set(docRefActual, {
                    monedas: nuevoSaldo,
                    recientes: nuevosRecientes,
                    ultimaActualizacion: firebase.firestore.FieldValue.serverTimestamp()
                }, { merge: true });

                const histRef = docRefActual.collection(SUBCOL_HISTORIAL).doc();
                tx.set(histRef, {
                    titulo: tituloCancion,
                    key: key,
                    monedas: CONFIG.MONEDAS_POR_CANCION,
                    fecha: firebase.firestore.FieldValue.serverTimestamp(),
                    src: srcCancion ? String(srcCancion).slice(0, 200) : ''
                });

                monedasActuales = nuevoSaldo;
                ultimaCancionRecompensada[key] = ahora;
                historialSesion.push(ahora);
            });

            actualizarBadge(true);
            mostrarToast('+1 🪙 por escuchar completa');

        } catch (e) {
            warn('Error otorgando moneda:', e);
        } finally {
            procesando = false;
        }
    }

    /* ---------- LISTENER DEL REPRODUCTOR ---------- */
    function iniciarListener() {
        if (listenerActivo) return;
        const audio = document.getElementById('audio-player');
        if (!audio) {
            setTimeout(iniciarListener, 500);
            return;
        }
        if (audio.dataset.monedasListener === '1') {
            listenerActivo = true;
            return;
        }
        audio.dataset.monedasListener = '1';
        listenerActivo = true;

        audio.addEventListener('ended', function () {
            try {
                const dur = audio.duration;
                const cur = audio.currentTime;

                if (!dur || !isFinite(dur) || dur <= 0) return;

                const porcentaje = cur / dur;
                const segundosEscuchados = cur;

                if (segundosEscuchados < CONFIG.MIN_SEGUNDOS_ESCUCHA) {
                    warn('Escucha muy corta:', segundosEscuchados.toFixed(1), 's');
                    return;
                }
                if (porcentaje < CONFIG.PORCENTAJE_MINIMO) {
                    warn('Porcentaje insuficiente:', (porcentaje * 100).toFixed(1), '%');
                    return;
                }

                let titulo = '';
                const playerTitleEl = document.getElementById('player-title');
                if (playerTitleEl) titulo = (playerTitleEl.textContent || '').trim();

                if (!titulo) {
                    const activeTitleEl = document.querySelector('.playlist-item.active .item-title');
                    if (activeTitleEl) titulo = (activeTitleEl.textContent || '').trim();
                }

                if (!titulo) {
                    warn('Sin título, no se otorga moneda');
                    return;
                }

                otorgarMoneda(titulo, audio.src);
            } catch (err) {
                warn('Error en listener ended:', err);
            }
        });

        log('Listener de monedas activo en #audio-player');
    }

    /* ---------- HOOK CON AUTENTICACIÓN ---------- */
    function iniciarAuthHook() {
        if (authHookActivo) return;

        if (typeof firebase === 'undefined' || !firebase.auth) {
            setTimeout(iniciarAuthHook, 500);
            return;
        }
        authHookActivo = true;

        firebase.auth().onAuthStateChanged(async function (user) {
            userActual = user;
            if (user) {
                log('Usuario detectado, cargando monedas...');
                await cargarMonedas(user);
                iniciarListener();
            } else {
                monedasActuales = 0;
                monedasCargadas = false;
                docRefActual = null;
                ultimaCancionRecompensada = {};
                historialSesion = [];
                const el = document.getElementById('monedas-badge');
                if (el) el.classList.remove('visible');
                log('Sesión cerrada, monedas ocultas');
            }
        });
    }

    /* ---------- API PÚBLICA ---------- */
    window.__monedasApi = {
        getSaldo: function () { return monedasActuales; },
        isCanjeActivo: function () { return CONFIG.CANJE_ACTIVO; },
        getConfig: function () {
            return {
                MONEDAS_POR_CANCION: CONFIG.MONEDAS_POR_CANCION,
                MIN_SEGUNDOS_ESCUCHA: CONFIG.MIN_SEGUNDOS_ESCUCHA,
                PORCENTAJE_MINIMO: CONFIG.PORCENTAJE_MINIMO,
                COOLDOWN_MISMA_CANCION_MS: CONFIG.COOLDOWN_MISMA_CANCION_MS,
                MAX_MONEDAS_POR_HORA: CONFIG.MAX_MONEDAS_POR_HORA,
                CANJE_ACTIVO: CONFIG.CANJE_ACTIVO
            };
        },
        canjear: function () {
            if (!CONFIG.CANJE_ACTIVO) {
                console.warn('[🪙 MONEDAS] El sistema de canje está desactivado.');
                return { ok: false, motivo: 'CANJE_DESHABILITADO' };
            }
            return { ok: false, motivo: 'NO_IMPLEMENTADO' };
        },
        recargar: async function () {
            if (userActual) await cargarMonedas(userActual);
        }
    };

    /* ---------- ARRANQUE ---------- */
    function init() {
        crearBadge();
        iniciarAuthHook();
        iniciarListener();
        log('Sistema de monedas inicializado. Canje activo:', CONFIG.CANJE_ACTIVO);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
