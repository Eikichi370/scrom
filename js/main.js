/**
 * Script principal - Version simplifiée pour export SCORM
 */

let autoSaveTimer = null;

// Initialisation
document.addEventListener('DOMContentLoaded', function() {
    log('✅ Application TP-CV démarrée', 'info');
    log('📊 Capture des données SCORM en temps réel', 'success');
    startAutoRefresh();
});

// Auto-actualisation
function startAutoRefresh() {
    if (autoSaveTimer) clearInterval(autoSaveTimer);
    
    autoSaveTimer = setInterval(() => {
        // Juste pour garder l'interface active
    }, 10000);
    
    log('Auto-actualisation démarrée', 'info');
}

// Interface de log
function log(message, type = 'info') {
    const timestamp = new Date().toLocaleTimeString();
    const logEntry = `[${timestamp}] ${message}`;
    
    console[type === 'error' ? 'error' : 'log'](logEntry);
    
    const logContainer = document.getElementById('log-container');
    if (logContainer) {
        const entry = document.createElement('div');
        entry.className = `log-entry ${type}`;
        entry.textContent = logEntry;
        
        logContainer.appendChild(entry);
        
        // Garde seulement les 20 dernières entrées
        const entries = logContainer.querySelectorAll('.log-entry');
        if (entries.length > 20) {
            entries[0].remove();
        }
        
        logContainer.scrollTop = logContainer.scrollHeight;
    }
}

// Écoute des messages de l'iframe (pour communication SCORM)
window.addEventListener('message', (event) => {
    // Vérifier que le message vient de notre iframe
    if (event.origin === 'http://localhost:8000') {
        
        // Si c'est des données SCORM
        if (event.data && event.data.type === 'scorm') {
            processSCORMData(event.data.subtype, event.data.data);
        } else {
            log('📨 Message iframe: ' + JSON.stringify(event.data), 'info');
        }
    }
});

// Nettoyage
window.addEventListener('beforeunload', () => {
    if (autoSaveTimer) clearInterval(autoSaveTimer);
});

// Gestion iframe

function reloadIframe() {
    const iframe = document.getElementById('lms-iframe');
    if (iframe) {
        iframe.src = iframe.src; // Force le rechargement
        log('Iframe rechargée', 'info');
    }
}

function handleIframeLoad() {
    log('✅ Iframe chargée avec succès', 'success');
}

function handleIframeError() {
    log('❌ Erreur de chargement de l\'iframe', 'error');
}

// Variables globales pour les données SCORM
window.currentSCORMData = {};

// Traiter les données SCORM reçues
function processSCORMData(subtype, data) {
    switch(subtype) {
        case 'api_detected':
            log(`🎯 SCORM ${data.version} détecté dans l'iframe`, 'success');
            break;
            
        case 'initialized':
            log('✅ SCORM initialisé dans l\'iframe', 'success');
            break;
            
        case 'data_set':
            log(`📝 ${data.key} = ${data.value}`, 'info');
            // Stocker les données au fur et à mesure
            window.currentSCORMData[data.key] = data.value;
            updateProgressDisplay(data.key, data.value);
            break;
            
        case 'initial_data':
        case 'all_data':
            log('📊 Données SCORM complètes reçues', 'success');
            // Fusionner avec les données existantes
            window.currentSCORMData = { ...window.currentSCORMData, ...data };
            displayAllSCORMData(window.currentSCORMData);
            break;
            
        case 'committed':
            log('💾 Données SCORM committées', 'success');
            break;
    }
}

// Mettre à jour l'affichage de progression
function updateProgressDisplay(key, value) {
    const container = document.getElementById('progress-list');
    if (!container) return;
    
    // Affichage des données importantes
    const importantData = {
        'Utilisateur': window.currentSCORMData['cmi.core.student_name'] || 'Non défini',
        'Statut': window.currentSCORMData['cmi.core.lesson_status'] || 'Non défini',
        'Temps de session': window.currentSCORMData['cmi.core.session_time'] || '0000:00:00',
        'Score': window.currentSCORMData['cmi.core.score.raw'] || 'Non défini'
    };
    
    let html = '<div class="progress-item completed">';
    html += '<div class="progress-title">🎯 TP-CV - Données SCORM</div>';
    html += '<div class="progress-details">';
    
    // Afficher les données importantes
    Object.entries(importantData).forEach(([label, value]) => {
        html += `<strong>${label}:</strong> ${value}<br>`;
    });
    
    html += `<small>Dernière MAJ: ${new Date().toLocaleTimeString()}</small><br>`;
    html += `<small>Total données: ${Object.keys(window.currentSCORMData).length}</small>`;
    html += '</div></div>';
    
    container.innerHTML = html;
}

// Afficher toutes les données SCORM
function displayAllSCORMData(data) {
    log('📄 === DONNÉES SCORM DISPONIBLES ===', 'success');
    
    Object.entries(data).forEach(([key, value]) => {
        if (value !== undefined && value !== '' && value !== null) {
            log(`  ${key}: ${value}`, 'info');
        }
    });
    
    log('📄 === FIN DONNÉES SCORM ===', 'success');
}

// Fonction pour voir toutes les données SCORM
function getAllSCORMData() {
    log('📊 DONNÉES SCORM ACTUELLES:', 'success');
    
    if (Object.keys(window.currentSCORMData).length > 0) {
        console.table(window.currentSCORMData);
        log(`📈 ${Object.keys(window.currentSCORMData).length} clés de données disponibles`, 'info');
    } else {
        log('⚠️ Aucune donnée SCORM capturée pour le moment', 'info');
    }
    
    return window.currentSCORMData;
}

// Fonction pour exporter les données
function exportSCORMData() {
    const data = window.currentSCORMData;
    
    if (Object.keys(data).length === 0) {
        log('⚠️ Aucune donnée à exporter', 'error');
        return {};
    }
    
    // Préparer les données pour l'export
    const exportData = {
        timestamp: new Date().toISOString(),
        user_id: data['cmi.core.student_id'] || 'unknown',
        student_name: data['cmi.core.student_name'] || 'Unknown Student',
        lesson_status: data['cmi.core.lesson_status'] || 'not attempted',
        session_time: data['cmi.core.session_time'] || '0000:00:00',
        score_raw: data['cmi.core.score.raw'] || null,
        suspend_data: data['cmi.suspend_data'] || null,
        all_scorm_data: data
    };
    
    const jsonData = JSON.stringify(exportData, null, 2);
    
    log('📦 DONNÉES EXPORTÉES:', 'success');
    console.log('='.repeat(50));
    console.log('DONNÉES SCORM - PRÊTES POUR BDD');
    console.log('='.repeat(50));
    console.log(jsonData);
    console.log('='.repeat(50));
    
    // Copier dans le presse-papier (si possible)
    if (navigator.clipboard) {
        navigator.clipboard.writeText(jsonData).then(() => {
            log('✅ Données copiées dans le presse-papier !', 'success');
        }).catch(() => {
            log('⚠️ Copiez manuellement les données ci-dessus', 'info');
        });
    }
    
    log(`📊 Export terminé: ${Object.keys(data).length} champs SCORM`, 'success');
    return exportData;
}

// Fonction pour vider les données (nouveau cours)
function clearSCORMData() {
    window.currentSCORMData = {};
    
    // Réinitialiser l'affichage
    const container = document.getElementById('progress-list');
    if (container) {
        container.innerHTML = `
            <div class="progress-item">
                <div class="progress-title">🔄 En attente des données SCORM...</div>
                <div class="progress-details">Les données apparaîtront quand vous interagirez avec le cours.</div>
            </div>
        `;
    }
    
    log('🗑️ Données SCORM remises à zéro !', 'success');
}

// Export des fonctions
window.reloadIframe = reloadIframe;
window.handleIframeLoad = handleIframeLoad;
window.handleIframeError = handleIframeError;
window.getAllSCORMData = getAllSCORMData;
window.exportSCORMData = exportSCORMData;
window.clearSCORMData = clearSCORMData;
window.log = log;