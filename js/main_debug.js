/**
 * Script de debug pour identifier la source des rafraîchissements
 */

console.log('%c🔍 MODE DEBUG ACTIVÉ - Surveillance des rafraîchissements', 'background: red; color: white; font-size: 16px; padding: 5px;');

// Compteur de rafraîchissements
let reloadCount = parseInt(sessionStorage.getItem('reloadCount') || '0');
reloadCount++;
sessionStorage.setItem('reloadCount', reloadCount.toString());

console.log(`📊 Nombre de rafraîchissements depuis l'ouverture: ${reloadCount}`);

if (reloadCount > 3) {
    console.error('🚨 BOUCLE DE RAFRAÎCHISSEMENT DÉTECTÉE !');
    console.error('La page s\'est rafraîchie plus de 3 fois.');
    
    // Afficher une alerte
    const alertDiv = document.createElement('div');
    alertDiv.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        background: red;
        color: white;
        padding: 20px;
        text-align: center;
        font-size: 18px;
        font-weight: bold;
        z-index: 99999;
    `;
    alertDiv.textContent = `⚠️ BOUCLE DE RAFRAÎCHISSEMENT DÉTECTÉE ! (${reloadCount} reloads)`;
    
    if (document.body) {
        document.body.prepend(alertDiv);
    } else {
        document.addEventListener('DOMContentLoaded', () => {
            document.body.prepend(alertDiv);
        });
    }
}

// Intercepter TOUS les appels qui pourraient causer un reload
const originalFetch = window.fetch;
window.fetch = function(...args) {
    console.log('📡 FETCH intercepté:', args[0]);
    return originalFetch.apply(this, arguments)
        .then(response => {
            console.log('✅ FETCH réussi:', args[0], response.status);
            return response;
        })
        .catch(error => {
            console.error('❌ FETCH échoué:', args[0], error);
            throw error;
        });
};

// Intercepter XMLHttpRequest
const originalOpen = XMLHttpRequest.prototype.open;
XMLHttpRequest.prototype.open = function(method, url, ...rest) {
    console.log('🌐 XHR intercepté:', method, url);
    return originalOpen.apply(this, [method, url, ...rest]);
};

// Intercepter les reloads
const originalReload = window.location.reload;
window.location.reload = function() {
    console.error('🚨 RELOAD APPELÉ !');
    console.trace('Stack trace du reload:');
    
    // Demander confirmation en mode debug
    if (confirm('⚠️ Un reload a été intercepté. Voulez-vous vraiment recharger ?')) {
        return originalReload.apply(this, arguments);
    } else {
        console.log('❌ Reload annulé par l\'utilisateur');
        return false;
    }
};

// Intercepter location.href changes
let currentHref = window.location.href;
setInterval(() => {
    if (window.location.href !== currentHref) {
        console.error('🚨 LOCATION.HREF CHANGÉ !');
        console.error('De:', currentHref);
        console.error('Vers:', window.location.href);
        console.trace('Stack trace:');
        currentHref = window.location.href;
    }
}, 100);

// Intercepter les erreurs
window.addEventListener('error', (event) => {
    console.error('❌ ERREUR GLOBALE CAPTURÉE:');
    console.error('Message:', event.message);
    console.error('Fichier:', event.filename);
    console.error('Ligne:', event.lineno);
    console.error('Erreur:', event.error);
    
    // NE PAS BLOQUER - juste logger
    return false;
});

// Intercepter les promises rejetées
window.addEventListener('unhandledrejection', (event) => {
    console.error('❌ PROMISE REJETÉE CAPTURÉE:');
    console.error('Raison:', event.reason);
    
    // NE PAS BLOQUER - juste logger
    return false;
});

// Surveiller les changements de visibility
document.addEventListener('visibilitychange', () => {
    console.log('👁️ Visibilité changée:', document.visibilityState);
});

// Surveiller beforeunload
window.addEventListener('beforeunload', (event) => {
    console.warn('⚠️ BEFOREUNLOAD déclenché');
    console.trace('Stack trace:');
});

// Surveiller les popstate (navigation)
window.addEventListener('popstate', (event) => {
    console.warn('⬅️ POPSTATE (navigation arrière/avant)');
    console.log('State:', event.state);
});

// Timer pour détecter les setInterval suspects
const originalSetInterval = window.setInterval;
window.setInterval = function(callback, delay, ...args) {
    console.log(`⏰ setInterval créé: ${delay}ms`);
    console.trace('Créé par:');
    
    if (delay < 1000) {
        console.warn(`⚠️ setInterval très rapide détecté: ${delay}ms - Risque de problèmes !`);
    }
    
    return originalSetInterval(callback, delay, ...args);
};

// Surveiller les postMessage
window.addEventListener('message', (event) => {
    console.log('📨 MESSAGE reçu:', event.origin);
    console.log('Type:', event.data?.type);
    console.log('Subtype:', event.data?.subtype);
    console.log('Data:', event.data);
});

console.log('%c✅ Surveillance active - Tous les events seront loggés', 'background: green; color: white; padding: 5px;');
console.log('📋 Pour réinitialiser le compteur: sessionStorage.clear()');

