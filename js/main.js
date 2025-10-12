/**
 * Script principal - Version Q1 avec persistance SCORM  
 * STABLE - Sans rafraîchissements automatiques
 * Synchronisation BDD + localStorage
 */

// Gestion d'erreurs globale pour éviter les plantages
window.addEventListener('error', function(event) {
    console.error('❌ Erreur JavaScript capturée:', event.error);
    console.error('📍 Fichier:', event.filename, 'Ligne:', event.lineno);
    console.error('📝 Message:', event.message);
    console.log('🛑 ARRÊT PROPAGATION pour éviter reload automatique');
    
    // Empêcher le plantage de l'application
    event.preventDefault();
    event.stopPropagation();
    return true;
});

window.addEventListener('unhandledrejection', function(event) {
    console.error('❌ Promise rejetée capturée:', event.reason);
    console.log('🛑 ARRÊT PROPAGATION pour éviter reload automatique');
    
    // Empêcher le plantage de l'application  
    event.preventDefault();
    event.stopPropagation();
    return true;
});

// Intercepteurs de reload déjà définis dans main_debug.js
// Ne pas redéfinir pour éviter les conflits

let autoSaveTimer = null;
let isOnline = navigator.onLine;

// Configuration
const CONFIG = {
    apiEndpoint: 'http://localhost:8000/api/scorm/progress',
    storageKey: 'scorm_progress_parent_q1',
    courseId: 'q1',
    defaultUserId: 'student_q1_001' // Fallback uniquement
};

// Fonction pour obtenir l'userId (synchronisé avec l'iframe)
function getPersistedUserId() {
    try {
        // Essayer de récupérer depuis localStorage parent
        const stored = localStorage.getItem(CONFIG.storageKey);
        if (stored) {
            const data = JSON.parse(stored);
            if (data.userId) {
                console.log('🆔 userId parent restauré:', data.userId);
                return data.userId;
            }
        }
    } catch (e) {
        console.warn('Impossible de lire userId depuis storage parent');
    }
    
    // Sinon utiliser le default en attendant que l'iframe nous envoie le sien
    return CONFIG.defaultUserId;
}

// Variables globales
let currentUserId = getPersistedUserId();
let lastSavedData = {};

// Initialisation
document.addEventListener('DOMContentLoaded', function() {
    log('✅ Application Q1 Adapt démarrée avec persistance', 'info');
    log('📊 Synchronisation BDD + localStorage active', 'success');
    
    // Vérifier la connectivité
    checkConnectivity();
    
    // Essayer de restaurer les données au démarrage
    restoreProgressOnStart();
    
    startAutoRefresh();
});

// ========================================
// GESTION CONNECTIVITÉ ET RESTAURATION
// ========================================

function checkConnectivity() {
    isOnline = navigator.onLine;
    log(`🌐 Statut réseau: ${isOnline ? 'Connecté' : 'Hors ligne'}`, isOnline ? 'success' : 'info');
    
    // Écouter les changements de connectivité
    window.addEventListener('online', () => {
        isOnline = true;
        log('🌐 Reconnexion détectée - Synchronisation BDD...', 'success');
        syncWithDatabase();
    });
    
    window.addEventListener('offline', () => {
        isOnline = false;
        log('🌐 Connexion perdue - Mode localStorage uniquement', 'info');
    });
}

async function restoreProgressOnStart() {
    log('🔄 Tentative de restauration des avancements...', 'info');
    
    // Signaler que la restauration est en cours
    window.restorationInProgress = true;
    window.restorationComplete = false;
    
    try {
        // Prioriser la BDD si en ligne
        let restoredData = null;
        
        if (isOnline) {
            restoredData = await loadProgressFromAPI();
        }
        
        // Sinon essayer localStorage
        if (!restoredData) {
            restoredData = loadProgressFromStorage();
        }
        
        if (restoredData && Object.keys(restoredData).length > 0) {
            window.currentSCORMData = { ...window.currentSCORMData, ...restoredData };
            displayAllSCORMData(window.currentSCORMData);
            updateProgressDisplay('restored', 'Données restaurées');
            log(`✅ Avancements restaurés: ${Object.keys(restoredData).length} clés`, 'success');
        } else {
            log('🆕 Nouveau cours - Aucun avancement à restaurer', 'info');
        }
    } catch (error) {
        log('❌ Erreur lors de la restauration: ' + error.message, 'error');
    } finally {
        // Signaler que la restauration est terminée
        window.restorationInProgress = false;
        window.restorationComplete = true;
        log('✅ Restauration parent terminée', 'info');
    }
}

async function loadProgressFromAPI() {
    try {
        const url = `${CONFIG.apiEndpoint}/${currentUserId}/${CONFIG.courseId}`;
        const response = await fetch(url);
        
        if (response.ok) {
            const result = await response.json();
            if (result.found && result.data) {
                log('📋 Données récupérées depuis BDD', 'success');
                return result.data.all_data;
            }
        }
        return null;
    } catch (error) {
        log('❌ Erreur lecture BDD: ' + error.message, 'error');
        return null;
    }
}

function loadProgressFromStorage() {
    try {
        const stored = localStorage.getItem(CONFIG.storageKey);
        if (stored) {
            const storageData = JSON.parse(stored);
            if (storageData.userId === currentUserId && 
                storageData.courseId === CONFIG.courseId) {
                log('📋 Données récupérées depuis localStorage', 'info');
                return storageData.data;
            }
        }
        return null;
    } catch (error) {
        log('❌ Erreur lecture localStorage: ' + error.message, 'error');
        return null;
    }
}

function saveProgressToStorage(data) {
    try {
        const storageData = {
            userId: currentUserId, // Sauvegarder l'userId pour persistance
            courseId: CONFIG.courseId,
            data: data,
            timestamp: new Date().toISOString()
        };
        localStorage.setItem(CONFIG.storageKey, JSON.stringify(storageData));
        log('💾 Sauvegarde localStorage OK (userId: ' + currentUserId + ')', 'info');
        return true;
    } catch (error) {
        log('❌ Erreur sauvegarde localStorage: ' + error.message, 'error');
        return false;
    }
}

async function saveProgressToAPI(data) {
    if (!isOnline) {
        log('🌐 Hors ligne - Sauvegarde BDD reportée', 'info');
        return false;
    }
    
    try {
        const payload = {
            user_id: currentUserId,
            course_id: CONFIG.courseId,
            student_name: data['cmi.core.student_name'] || data['cmi.learner_name'],
            lesson_status: data['cmi.core.lesson_status'] || data['cmi.completion_status'],
            session_time: data['cmi.core.session_time'] || data['cmi.session_time'],
            total_time: data['cmi.core.total_time'] || data['cmi.total_time'],
            score_raw: data['cmi.core.score.raw'] || data['cmi.score.raw'],
            score_min: data['cmi.core.score.min'] || data['cmi.score.min'],
            score_max: data['cmi.core.score.max'] || data['cmi.score.max'],
            lesson_location: data['cmi.core.lesson_location'] || data['cmi.location'],
            suspend_data: data['cmi.suspend_data'],
            exit_status: data['cmi.core.exit'] || data['cmi.exit'],
            all_data: data
        };
        
        const response = await fetch(CONFIG.apiEndpoint, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        });
        
        if (response.ok) {
            const result = await response.json();
            log('💾 Sauvegarde BDD OK', 'success');
            return true;
        } else {
            log('❌ Erreur sauvegarde BDD: ' + response.status, 'error');
            return false;
        }
    } catch (error) {
        log('❌ Erreur réseau BDD: ' + error.message, 'error');
        return false;
    }
}

async function syncWithDatabase() {
    if (!isOnline || Object.keys(window.currentSCORMData).length === 0) {
        return;
    }
    
    log('🔄 Synchronisation avec la base de données...', 'info');
    
    const success = await saveProgressToAPI(window.currentSCORMData);
    if (success) {
        lastSavedData = { ...window.currentSCORMData };
        log('✅ Synchronisation BDD terminée', 'success');
    }
}

function startAutoRefresh() {
    // DÉSACTIVER l'auto-sauvegarde pour éviter les rafraîchissements
    log('⚠️ Auto-sauvegarde désactivée pour éviter les rafraîchissements', 'info');
    
    // On garde juste une sauvegarde avant fermeture
    // Pas de timer continu qui cause des problèmes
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
    // Vérifier que le message vient de notre iframe (accepter localhost:8000)
    if (event.origin === 'http://localhost:8000' || 
        event.origin === 'http://127.0.0.1:8000' || 
        event.origin === 'https://localhost:8000') {
        
        console.log('📨 Message reçu de l\'iframe:', event.data);
        
        // Si c'est des données SCORM
        if (event.data && event.data.type === 'scorm') {
            processSCORMData(event.data.subtype, event.data.data);
        } else {
            log('📨 Message iframe: ' + JSON.stringify(event.data), 'info');
        }
    } else {
        console.log('⚠️ Message ignoré d\'origine inconnue:', event.origin);
    }
});

// Nettoyage
window.addEventListener('beforeunload', () => {
    if (autoSaveTimer) clearInterval(autoSaveTimer);
    if (Object.keys(window.currentSCORMData).length > 0) {
        saveProgressToStorage(window.currentSCORMData);
        log('💾 Sauvegarde avant fermeture', 'info');
    }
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
    try {
        switch(subtype) {
        case 'request_userid':
            log('🆔 Iframe demande userId - envoi en cours', 'info');
            
            // Envoyer l'userId parent à l'iframe
            const iframe = document.getElementById('lms-iframe');
            if (iframe && iframe.contentWindow) {
                iframe.contentWindow.postMessage({
                    type: 'parent_userid_response',
                    userId: currentUserId
                }, 'http://localhost:8000');
                
                log(`📤 userId envoyé à iframe: ${currentUserId}`, 'success');
            }
            break;
            
        case 'api_detected':
            log(`🎯 SCORM ${data.version} détecté dans l'iframe`, 'success');
            break;
            
        case 'initialized':
            log('✅ SCORM initialisé dans l\'iframe', 'success');
            break;
            
        case 'data_set':
            log(`📝 ${data.key} = ${data.value}`, 'info');
            
            // Fusionner avec toutes les données reçues
            if (data.allData) {
                window.currentSCORMData = { ...window.currentSCORMData, ...data.allData };
            } else {
                window.currentSCORMData[data.key] = data.value;
            }
            
            updateProgressDisplay(data.key, data.value);
            
            // Identifier l'utilisateur si possible
            if (data.key === 'cmi.core.student_id' || data.key === 'cmi.learner_id') {
                currentUserId = data.value;
                log('👤 Utilisateur identifié: ' + currentUserId, 'success');
            }
            
            // Sauvegarder en localStorage parent
            saveProgressToStorage(window.currentSCORMData);
            
            // Sauvegarder en BDD si en ligne (avec throttling naturel)
            if (isOnline && data.allData) {
                saveProgressToAPI(window.currentSCORMData);
            }
            break;
            
        case 'initial_data':
        case 'all_data':
            log('📊 Données SCORM complètes reçues', 'success');
            // Fusionner avec les données existantes
            window.currentSCORMData = { ...window.currentSCORMData, ...data };
            displayAllSCORMData(window.currentSCORMData);
            // Sauvegarder
            saveProgressToStorage(window.currentSCORMData);
            if (isOnline) {
                saveProgressToAPI(window.currentSCORMData);
            }
            break;
            
        case 'progress_restored':
            log(`📋 Avancements restaurés depuis ${data.source}`, 'success');
            window.currentSCORMData = { ...window.currentSCORMData, ...data.data };
            displayAllSCORMData(window.currentSCORMData);
            break;
            
        case 'progress_saved':
            log(`💾 Sauvegarde iframe: localStorage=${data.localStorage}`, 'success');
            
            // L'iframe a sauvegardé en localStorage et nous envoie les données pour la BDD
            if (data.data) {
                window.currentSCORMData = { ...window.currentSCORMData, ...data.data };
                
                // Sauvegarder en BDD si en ligne
                if (isOnline) {
                    saveProgressToAPI(window.currentSCORMData);
                }
            }
            break;
            
        case 'auto_save_request':
            log(`🔄 Demande auto-save iframe (${data.dataCount} clés)`, 'info');
            console.log('📊 Données reçues pour auto-save:', data);
            
            // Fusionner et sauvegarder en BDD
            if (data.data) {
                window.currentSCORMData = { ...window.currentSCORMData, ...data.data };
                console.log('📦 Données fusionnées, total:', Object.keys(window.currentSCORMData).length, 'clés');
                
                // Sauvegarder localStorage parent
                saveProgressToStorage(window.currentSCORMData);
                
                updateProgressDisplay();
                
                if (isOnline) {
                    console.log('🌐 Sauvegarde BDD en cours...');
                    saveProgressToAPI(window.currentSCORMData);
                } else {
                    console.warn('⚠️ Hors ligne - Sauvegarde BDD reportée');
                }
            } else {
                console.warn('⚠️ Pas de données dans auto_save_request');
            }
            break;
            
        case 'final_save':
            log(`💾 Sauvegarde finale iframe (${data.reason})`, 'success');
            
            if (data.data) {
                window.currentSCORMData = { ...window.currentSCORMData, ...data.data };
                saveProgressToStorage(window.currentSCORMData);
                
                if (isOnline) {
                    saveProgressToAPI(window.currentSCORMData);
                }
            }
            break;
            
        case 'visibility_save':
            log(`💾 Sauvegarde visibilité iframe (${data.reason})`, 'info');
            
            if (data.data) {
                window.currentSCORMData = { ...window.currentSCORMData, ...data.data };
                
                if (isOnline) {
                    saveProgressToAPI(window.currentSCORMData);
                }
            }
            break;
            
        case 'iframe_error':
            console.error('🚨 ERREUR DANS IFRAME DÉTECTÉE !');
            console.error('📝 Message:', data.message);
            console.error('📍 Fichier:', data.filename, 'Ligne:', data.lineno);
            log('❌ Erreur iframe: ' + data.message, 'error');
            // Cette erreur pourrait causer les reloads !
            break;
            
        case 'iframe_promise_rejection':
            console.error('🚨 PROMISE REJETÉE DANS IFRAME !');
            console.error('📝 Raison:', data.reason);
            log('❌ Promise rejetée iframe: ' + data.reason, 'error');
            // Cette promise pourrait causer les reloads !
            break;
            
        case 'committed':
            log('💾 Données SCORM committées', 'success');
            
            // Fusionner les données reçues
            if (data.data) {
                window.currentSCORMData = { ...window.currentSCORMData, ...data.data };
            }
            
            // Forcer une sauvegarde complète
            saveProgressToStorage(window.currentSCORMData);
            if (isOnline) {
                saveProgressToAPI(window.currentSCORMData);
            }
            
            updateProgressDisplay();
            break;
            
        case 'finished':
            log('🏁 Cours SCORM terminé', 'success');
            
            // Fusionner les données finales
            if (data.data) {
                window.currentSCORMData = { ...window.currentSCORMData, ...data.data };
            }
            
            // Sauvegarde finale complète
            saveProgressToStorage(window.currentSCORMData);
            if (isOnline) {
                saveProgressToAPI(window.currentSCORMData);
            }
            
            updateProgressDisplay();
            log(`✅ Sauvegarde finale: ${data.dataCount || 0} clés`, 'success');
            break;
            
        case 'bridge_ready':
            log('🌉 Bridge SCORM prêt: ' + data.message, 'success');
            
            // Synchroniser l'userId avec l'iframe
            if (data.userId) {
                currentUserId = data.userId;
                log('🆔 userId synchronisé avec iframe: ' + currentUserId, 'info');
            }
            
            // CRITIQUE : Envoyer immédiatement les données restaurées à l'iframe
            // AVANT que Adapt ne s'initialise !
            if (window.currentSCORMData && Object.keys(window.currentSCORMData).length > 0) {
                const iframe = document.getElementById('lms-iframe');
                if (iframe && iframe.contentWindow) {
                    iframe.contentWindow.postMessage({
                        type: 'parent_restore_data',
                        data: window.currentSCORMData
                    }, 'http://localhost:8000');
                    
                    log(`📤 URGENT: Données envoyées à iframe (${Object.keys(window.currentSCORMData).length} clés) avant init Adapt`, 'success');
                }
            }
            
            // Demander les données à l'iframe après un délai
            setTimeout(() => getIframeData(), 1000);
            break;
            
        case 'request_restore_data':
            log('📥 L\'iframe demande restauration depuis parent', 'info');
            
            // Attendre que la restauration parent soit terminée
            const waitForRestoration = () => {
                const checkRestoration = setInterval(() => {
                    if (window.restorationComplete) {
                        clearInterval(checkRestoration);
                        
                        log(`📦 Restauration parent terminée, envoi des données (${Object.keys(window.currentSCORMData).length} clés)`, 'info');
                        
                        const iframe = document.getElementById('lms-iframe');
                        if (iframe && iframe.contentWindow) {
                            iframe.contentWindow.postMessage({
                                type: 'parent_restore_data',
                                data: window.currentSCORMData
                            }, 'http://localhost:8000');
                            
                            if (Object.keys(window.currentSCORMData).length > 0) {
                                log(`📤 Données envoyées à iframe: ${Object.keys(window.currentSCORMData).length} clés`, 'success');
                                log(`📊 lesson_status envoyé: ${window.currentSCORMData['cmi.core.lesson_status']}`, 'info');
                            } else {
                                log('📭 Aucune donnée à envoyer (nouveau cours)', 'info');
                            }
                        }
                    }
                }, 50); // Vérifier toutes les 50ms
                
                // Timeout de sécurité après 5 secondes
                setTimeout(() => {
                    clearInterval(checkRestoration);
                    log('⏱️ Timeout restauration - Envoi des données actuelles', 'warn');
                    
                    const iframe = document.getElementById('lms-iframe');
                    if (iframe && iframe.contentWindow) {
                        iframe.contentWindow.postMessage({
                            type: 'parent_restore_data',
                            data: window.currentSCORMData
                        }, 'http://localhost:8000');
                    }
                }, 5000);
            };
            
            // Si la restauration est déjà terminée, envoyer immédiatement
            if (window.restorationComplete) {
                log(`📦 Restauration déjà terminée, envoi immédiat (${Object.keys(window.currentSCORMData).length} clés)`, 'info');
                
                const iframe = document.getElementById('lms-iframe');
                if (iframe && iframe.contentWindow) {
                    iframe.contentWindow.postMessage({
                        type: 'parent_restore_data',
                        data: window.currentSCORMData
                    }, 'http://localhost:8000');
                    
                    if (Object.keys(window.currentSCORMData).length > 0) {
                        log(`📤 Données envoyées à iframe: ${Object.keys(window.currentSCORMData).length} clés`, 'success');
                        log(`📊 lesson_status envoyé: ${window.currentSCORMData['cmi.core.lesson_status']}`, 'info');
                    } else {
                        log('📭 Aucune donnée à envoyer (nouveau cours)', 'info');
                    }
                }
            } else {
                log('⏳ Restauration parent en cours, attente...', 'info');
                waitForRestoration();
            }
            break;
            
        case 'all_data_response':
            log('📥 Données reçues de l\'iframe: ' + Object.keys(data).length + ' clés', 'success');
            console.log('📊 Données détaillées reçues:', data);
            
            // Fusionner les données reçues
            window.currentSCORMData = { ...window.currentSCORMData, ...data };
            
            // Sauvegarder dans localStorage parent
            saveProgressToStorage(window.currentSCORMData);
            
            // Sauvegarder en BDD si en ligne
            if (isOnline) {
                saveProgressToAPI(window.currentSCORMData);
            }
            
            // Mettre à jour l'affichage
            updateProgressDisplay();
            
            log('✅ Données synchronisées vers parent: ' + Object.keys(window.currentSCORMData).length + ' clés', 'success');
            break;
            
        case 'debug_response':
            log('🔍 Debug iframe: ' + data.dataCount + ' clés trouvées', 'info');
            console.log('📊 Debug iframe data:', data);
            break;
            
        case 'save_to_db_request':
            log('📤 Demande sauvegarde BDD de l\'iframe', 'info');
            // Sauvegarder les données reçues de l'iframe en BDD
            if (isOnline) {
                saveProgressToAPI(data);
                log('✅ Sauvegarde BDD effectuée pour l\'iframe', 'success');
            } else {
                log('❌ Impossible de sauvegarder - Hors ligne', 'error');
            }
            break;
    }
    } catch (error) {
        console.error('❌ Erreur processSCORMData:', error);
        log('❌ Erreur traitement données SCORM: ' + error.message, 'error');
        // NE PAS planter l'application à cause d'une erreur
    }
}

// Mettre à jour l'affichage de progression
function updateProgressDisplay(key, value) {
    const container = document.getElementById('progress-list');
    if (!container) return;
    
    // Affichage des données importantes
    const importantData = {
        'Utilisateur': window.currentSCORMData['cmi.core.student_name'] || currentUserId,
        'Statut': window.currentSCORMData['cmi.core.lesson_status'] || 'Non défini',
        'Temps de session': window.currentSCORMData['cmi.core.session_time'] || '0000:00:00',
        'Score': window.currentSCORMData['cmi.core.score.raw'] || 'Non défini',
        'Sauvegarde': isOnline ? '🌐 BDD + 💾 Local' : '💾 Local uniquement'
    };
    
    let html = '<div class="progress-item completed">';
    html += '<div class="progress-title">📚 Q1 Adapt - Données SCORM</div>';
    html += '<div class="progress-details">';
    
    // Afficher les données importantes
    Object.entries(importantData).forEach(([label, value]) => {
        html += `<strong>${label}:</strong> ${value}<br>`;
    });
    
    html += `<small>Dernière MAJ: ${new Date().toLocaleTimeString()}</small><br>`;
    html += `<small>Total données: ${Object.keys(window.currentSCORMData).length}</small><br>`;
    html += `<small>Connectivité: ${isOnline ? '🟢 En ligne' : '🔴 Hors ligne'}</small>`;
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
        user_id: data['cmi.core.student_id'] || currentUserId,
        student_name: data['cmi.core.student_name'] || 'Unknown Student',
        lesson_status: data['cmi.core.lesson_status'] || 'not attempted',
        session_time: data['cmi.core.session_time'] || '0000:00:00',
        score_raw: data['cmi.core.score.raw'] || null,
        suspend_data: data['cmi.suspend_data'] || null,
        storage_status: {
            localStorage: !!loadProgressFromStorage(),
            database: isOnline,
            lastSync: lastSavedData ? 'Synchronisé' : 'En attente'
        },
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
    lastSavedData = {};
    
    // Vider aussi les storages
    localStorage.removeItem(CONFIG.storageKey);
    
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
    
    log('🗑️ Données SCORM remises à zéro (local + distant) !', 'success');
}

// Fonction pour forcer la synchronisation
async function forceSyncData() {
    if (!isOnline) {
        log('❌ Impossible de synchroniser - Hors ligne', 'error');
        return;
    }
    
    if (Object.keys(window.currentSCORMData).length === 0) {
        log('❌ Aucune donnée à synchroniser', 'error');
        return;
    }
    
    log('🔄 Synchronisation forcée...', 'info');
    const success = await saveProgressToAPI(window.currentSCORMData);
    
    if (success) {
        lastSavedData = { ...window.currentSCORMData };
        log('✅ Synchronisation forcée terminée', 'success');
    } else {
        log('❌ Échec de la synchronisation forcée', 'error');
    }
}

// Fonction de debug pour communication iframe
function debugIframeComm() {
    log('🔍 Test communication iframe...', 'info');
    
    const iframe = document.getElementById('lms-iframe');
    if (iframe && iframe.contentWindow) {
        // Envoyer un message de test à l'iframe
        iframe.contentWindow.postMessage({
            type: 'debug',
            action: 'getData'
        }, 'http://localhost:8000');
        
        log('📤 Message de debug envoyé à l\'iframe', 'info');
    } else {
        log('❌ Iframe non trouvée ou non accessible', 'error');
    }
}

// Fonction pour récupérer les données depuis l'iframe
function getIframeData() {
    log('🔍 Demande de données à l\'iframe...', 'info');
    
    const iframe = document.getElementById('lms-iframe');
    if (iframe && iframe.contentWindow) {
        // Demander les données à l'iframe
        iframe.contentWindow.postMessage({
            type: 'parent_request',
            action: 'sendAllData'
        }, 'http://localhost:8000');
        
        log('📤 Demande de données envoyée à l\'iframe', 'info');
    } else {
        log('❌ Impossible de communiquer avec l\'iframe', 'error');
    }
}

// Export des fonctions
window.reloadIframe = reloadIframe;
window.handleIframeLoad = handleIframeLoad;
window.handleIframeError = handleIframeError;
window.getAllSCORMData = getAllSCORMData;
window.exportSCORMData = exportSCORMData;
window.clearSCORMData = clearSCORMData;
window.forceSyncData = forceSyncData;
window.debugIframeComm = debugIframeComm;
window.getIframeData = getIframeData;
window.log = log;