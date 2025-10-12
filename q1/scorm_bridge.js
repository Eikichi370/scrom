/**
 * Bridge SCORM optimisé pour Q1 Adapt
 * Gestion BDD + localStorage SANS boucles infinies
 * Compatible avec le framework Adapt
 */

(function() {
    'use strict';
    
    console.log('🌉 Bridge SCORM Q1 Adapt activé (mode optimisé)');
    
    // ⚠️ PUBLIER UNE API PLACEHOLDER IMMÉDIATEMENT pour que Adapt la trouve !
    if (!window.API) {
        window.API = {
            _placeholder: true,
            LMSInitialize: () => { console.log('⏳ API placeholder - Initialisation en attente...'); return 'false'; },
            LMSGetValue: () => { console.log('⏳ API placeholder - GetValue en attente...'); return ''; },
            LMSSetValue: () => { console.log('⏳ API placeholder - SetValue en attente...'); return 'false'; },
            LMSCommit: () => 'false',
            LMSFinish: () => 'false',
            LMSGetLastError: () => '0',
            LMSGetErrorString: () => '',
            LMSGetDiagnostic: () => ''
        };
        console.log('📌 API placeholder publiée - sera remplacée après chargement des données');
    }
    
    // INTERCEPTEUR D'ERREURS DANS L'IFRAME - CRITIQUE POUR DEBUG
    window.addEventListener('error', function(event) {
        console.error('❌ ERREUR IFRAME capturée:', event.error);
        console.error('📍 Fichier iframe:', event.filename, 'Ligne:', event.lineno);
        console.error('📝 Message iframe:', event.message);
        console.log('🛑 Erreur iframe bloquée pour éviter reload parent');
        
        // Signaler au parent qu'il y a eu une erreur dans l'iframe
        sendToParent('iframe_error', {
            message: event.message,
            filename: event.filename,
            lineno: event.lineno,
            error: event.error ? event.error.toString() : 'Unknown error'
        });
        
        event.preventDefault();
        event.stopPropagation();
        return true;
    });
    
    window.addEventListener('unhandledrejection', function(event) {
        console.error('❌ Promise rejetée dans iframe:', event.reason);
        console.log('🛑 Promise rejetée bloquée pour éviter reload parent');
        
        sendToParent('iframe_promise_rejection', {
            reason: event.reason ? event.reason.toString() : 'Unknown rejection'
        });
        
        event.preventDefault();
        event.stopPropagation();
        return true;
    });
    
    // Configuration
    const CONFIG = {
        parentOrigin: '*',
        apiEndpoint: 'http://localhost:8000/api/scorm/progress',
        storageKey: 'scorm_progress_q1',
        courseId: 'q1',
        autoSaveInterval: 45000, // 45 secondes pour Adapt
        maxSaveFrequency: 5000 // Minimum 5s entre deux sauvegardes
    };
    
    // Variables globales
    let scormAPI = null;
    
    // PERSISTER L'USER ID pour garder le même entre les sessions
    function getUserId() {
        // Vérifier si un userId existe déjà en localStorage
        let stored = null;
        try {
            const storageData = localStorage.getItem(CONFIG.storageKey);
            if (storageData) {
                const parsed = JSON.parse(storageData);
                if (parsed.userId) {
                    return parsed.userId;
                }
            }
        } catch (e) {
            console.warn('Impossible de lire userId depuis storage');
        }
        
        // Sinon créer un nouveau userId et le sauvegarder
        const newUserId = 'student_q1_' + Date.now();
        console.log('🆔 Nouveau userId créé:', newUserId);
        return newUserId;
    }
    
    let currentUserId = getUserId();
    let progressData = {};
    let lastSavedTime = 0;
    let lastSavedData = {};
    let autoSaveTimer = null;
    let isInitialized = false;
    
    // ========================================
    // GESTION LOCALSTORAGE
    // ========================================
    
    function saveToLocalStorage(data) {
        // Throttling: ne pas sauvegarder trop souvent
        const now = Date.now();
        if (now - lastSavedTime < CONFIG.maxSaveFrequency) {
            return true; // Skip pour éviter les sauvegardes trop fréquentes
        }
        
        // Ne sauvegarder que si les données ont changé
        const dataStr = JSON.stringify(data);
        const lastStr = JSON.stringify(lastSavedData);
        if (dataStr === lastStr) {
            return true;
        }
        
        try {
            const storageData = {
                userId: currentUserId,
                courseId: CONFIG.courseId,
                data: data,
                timestamp: new Date().toISOString()
            };
            localStorage.setItem(CONFIG.storageKey, JSON.stringify(storageData));
            console.log('📦 Données Q1 sauvées en localStorage');
            lastSavedTime = now;
            lastSavedData = { ...data };
            return true;
        } catch (error) {
            console.error('❌ Erreur sauvegarde localStorage:', error);
            return false;
        }
    }
    
    function loadFromLocalStorage() {
        try {
            const stored = localStorage.getItem(CONFIG.storageKey);
            if (stored) {
                const storageData = JSON.parse(stored);
                if (storageData.courseId === CONFIG.courseId) {
                    console.log('📋 Données Q1 restaurées depuis localStorage');
                    console.log('🆔 userId restauré:', storageData.userId);
                    // Ne pas écraser currentUserId s'il est déjà défini
                    // Car il a été initialisé depuis getUserId() qui a déjà lu le storage
                    return storageData.data;
                }
            }
            return null;
        } catch (error) {
            console.error('❌ Erreur lecture localStorage:', error);
            return null;
        }
    }
    
    // ========================================
    // GESTION API/BDD
    // ========================================
    
    async function saveToDB(data) {
        // Throttling: ne pas sauvegarder trop souvent
        const now = Date.now();
        if (now - lastSavedTime < CONFIG.maxSaveFrequency) {
            return true;
        }
        
        // Ne sauvegarder que si les données ont changé
        const dataStr = JSON.stringify(data);
        const lastStr = JSON.stringify(lastSavedData);
        if (dataStr === lastStr) {
            return true;
        }
        
        try {
            const payload = {
                user_id: currentUserId,
                course_id: CONFIG.courseId,
                student_name: data['cmi.core.student_name'] || 'Étudiant Q1',
                lesson_status: data['cmi.core.lesson_status'] || 'browsed',
                session_time: data['cmi.core.session_time'] || '0000:00:00',
                total_time: data['cmi.core.total_time'] || '0000:00:00',
                score_raw: data['cmi.core.score.raw'] || '',
                score_min: data['cmi.core.score.min'] || '',
                score_max: data['cmi.core.score.max'] || '',
                lesson_location: data['cmi.core.lesson_location'] || '',
                suspend_data: data['cmi.suspend_data'] || '',
                exit_status: data['cmi.core.exit'] || '',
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
                console.log('📦 Données Q1 sauvées en BDD');
                lastSavedTime = now;
                lastSavedData = { ...data };
                return true;
            } else {
                console.error('❌ Erreur sauvegarde BDD:', response.status);
                return false;
            }
        } catch (error) {
            console.error('❌ Erreur réseau sauvegarde BDD:', error);
            return false;
        }
    }
    
    async function loadFromDB() {
        try {
            const url = `${CONFIG.apiEndpoint}/${currentUserId}/${CONFIG.courseId}`;
            const response = await fetch(url);
            
            if (response.ok) {
                const result = await response.json();
                if (result.found && result.data) {
                    console.log('📋 Données Q1 restaurées depuis BDD');
                    return result.data.all_data;
                }
            }
            return null;
        } catch (error) {
            console.error('❌ Erreur lecture BDD:', error);
            return null;
        }
    }
    
    // ========================================
    // SIMULATEUR SCORM API POUR ADAPT
    // ========================================
    
    function createAdaptSCORMAPI() {
        const api = {
            LMSInitialize: function(param) {
                if (isInitialized) return 'true';
                console.log('🚀 SCORM LMSInitialize Q1');
                isInitialized = true;
                
                console.log('📊 État de progressData:');
                console.log('   Clés disponibles:', Object.keys(progressData));
                console.log('   lesson_status:', progressData['cmi.core.lesson_status']);
                console.log('   lesson_location:', progressData['cmi.core.lesson_location']);
                
                sendToParent('initialized', { success: true });
                return 'true';
            },
            
            LMSSetValue: function(key, value) {
                // Filtrage pour éviter les mises à jour excessives d'Adapt
                const oldValue = progressData[key];
                
                // ⚠️ PROTECTION CRITIQUE : Ne JAMAIS écraser un statut terminé par un statut inférieur !
                if (key === 'cmi.core.lesson_status') {
                    const statusPriority = {
                        'not attempted': 0,
                        'incomplete': 1,
                        'browsed': 2,
                        'completed': 3,
                        'passed': 4,
                        'failed': 3
                    };
                    
                    const oldPriority = statusPriority[oldValue] || 0;
                    const newPriority = statusPriority[value] || 0;
                    
                    if (oldPriority >= 3 && newPriority < 3) {
                        console.log('🛡️ PROTECTION : Refus d\'écraser', oldValue, 'par', value);
                        return 'true'; // Bloquer le changement !
                    }
                }
                
                if (oldValue !== value) {
                    progressData[key] = value;
                    
                    // Log pour debug
                    if (key.includes('lesson_status') || key.includes('score')) {
                        console.log('📝 SCORM Q1 Set:', key, '=', value);
                    }
                    
                    // ⚠️ CRITIQUE : Sauvegarder IMMÉDIATEMENT pour lesson_status et suspend_data
                    if (key === 'cmi.core.lesson_status' || key.includes('suspend_data')) {
                        console.log('💾 Sauvegarde FORCÉE pour:', key);
                        
                        // Bypass throttling pour ces clés critiques
                        try {
                            const storageData = {
                                userId: currentUserId,
                                courseId: CONFIG.courseId,
                                data: progressData,
                                timestamp: new Date().toISOString()
                            };
                            localStorage.setItem(CONFIG.storageKey, JSON.stringify(storageData));
                            console.log('✅ Sauvegarde localStorage iframe OK');
                            lastSavedData = { ...progressData };
                        } catch (error) {
                            console.error('❌ Erreur sauvegarde:', error);
                        }
                    }
                    
                    // Envoyer au parent
                    sendToParent('data_set', { 
                        key, 
                        value,
                        allData: progressData
                    });
                }
                return 'true';
            },
            
            LMSGetValue: function(key) {
                const value = progressData[key];
                
                // DEBUG : Afficher l'état de progressData pour lesson_status
                if (key === 'cmi.core.lesson_status') {
                    console.log('🔍 DEBUG LMSGetValue - lesson_status');
                    console.log('   progressData.keys:', Object.keys(progressData));
                    console.log('   progressData[lesson_status]:', progressData['cmi.core.lesson_status']);
                    console.log('   value récupérée:', value);
                }
                
                // Si la valeur n'existe pas, retourner les valeurs par défaut SCORM appropriées
                if (value === undefined || value === null) {
                    // Valeurs par défaut selon la spec SCORM
                    const defaults = {
                        'cmi.core.lesson_status': 'not attempted',
                        'cmi.core.exit': '',
                        'cmi.core.lesson_location': '',
                        'cmi.core.score.raw': '',
                        'cmi.suspend_data': ''
                    };
                    
                    const defaultValue = defaults[key] || '';
                    
                    // Log pour les valeurs importantes
                    if (key.includes('lesson_status') || key.includes('score')) {
                        console.log('📖 SCORM Q1 Get [DEFAULT]:', key, '=', defaultValue);
                        console.log('   ⚠️ VALEUR NON TROUVÉE DANS progressData !');
                    }
                    
                    return defaultValue;
                }
                
                // Log pour les valeurs importantes
                if (key.includes('lesson_status') || key.includes('score') || key.includes('suspend_data')) {
                    console.log('📖 SCORM Q1 Get [SAVED]:', key, '=', value);
                }
                
                return value || '';
            },
            
            LMSCommit: function(param) {
                console.log('💾 SCORM Q1 Commit [FORCÉ]');
                // Forcer la sauvegarde immédiate en localStorage
                saveToLocalStorage(progressData);
                
                // Demander au parent de sauvegarder en BDD
                sendToParent('committed', { 
                    success: true,
                    data: progressData,
                    dataCount: Object.keys(progressData).length
                });
                return 'true';
            },
            
            LMSFinish: function(param) {
                console.log('🏁 SCORM Q1 Finish');
                stopAutoSave();
                saveToLocalStorage(progressData);
                
                // Demander au parent de faire la sauvegarde finale en BDD
                sendToParent('finished', { 
                    success: true,
                    data: progressData,
                    dataCount: Object.keys(progressData).length
                });
                return 'true';
            },
            
            LMSGetLastError: function() { return '0'; },
            LMSGetErrorString: function(errorCode) { return 'No error'; },
            LMSGetDiagnostic: function(errorCode) { return 'No error'; }
        };
        
        return api;
    }
    
    // ========================================
    // GESTION COMMUNICATION PARENT
    // ========================================
    
    function sendToParent(type, data) {
        try {
            if (window.parent && window.parent !== window) {
                window.parent.postMessage({
                    type: 'scorm',
                    subtype: type,
                    data: data,
                    timestamp: new Date().getTime()
                }, CONFIG.parentOrigin);
            }
        } catch (error) {
            // Ignorer les erreurs de communication parent
        }
    }
    
    // ========================================
    // GESTION PERSISTANCE
    // ========================================
    
    async function restoreProgress() {
        console.log('🔄 Restauration des avancements Q1...');
        
        // ⚠️ IMPORTANT: Ne charger QUE depuis localStorage de l'iframe
        // NE PAS appeler loadFromDB() ici - cela crée une boucle infinie !
        // Le parent gérera la restauration depuis la BDD si nécessaire
        
        let restoredData = loadFromLocalStorage();
        
        if (restoredData && Object.keys(restoredData).length > 0) {
            console.log('✅ Avancements Q1 restaurés depuis localStorage iframe:', Object.keys(restoredData).length, 'clés');
            progressData = { ...progressData, ...restoredData };
            lastSavedData = { ...restoredData };
            
            sendToParent('progress_restored', {
                data: restoredData,
                source: 'localStorage_iframe'
            });
            
            return true;
        } else {
            console.log('🆕 Nouveau cours Q1 (pas de données localStorage iframe)');
            
            // Demander au parent s'il a des données à restaurer
            sendToParent('request_restore_data', {
                userId: currentUserId,
                courseId: CONFIG.courseId
            });
            
            return false;
        }
    }
    
    async function saveProgress() {
        if (Object.keys(progressData).length === 0) {
            return;
        }
        
        console.log('💾 Sauvegarde Q1 (uniquement localStorage iframe)...');
        
        // Sauvegarder SEULEMENT en localStorage iframe (pas de BDD depuis iframe)
        const localSaved = saveToLocalStorage(progressData);
        
        // Notifier le parent qu'il doit sauvegarder en BDD
        if (localSaved) {
            sendToParent('progress_saved', {
                localStorage: localSaved,
                database: false, // Le parent gérera la BDD
                dataCount: Object.keys(progressData).length,
                data: progressData // Envoyer les données au parent
            });
        }
    }
    
    // ========================================
    // INITIALISATION
    // ========================================
    
    function initializeSCORM() {
        console.log('🔧 Initialisation SCORM - Restauration depuis localStorage IFRAME uniquement');
        
        // ⚠️ SIMPLIFICATION : Restaurer IMMÉDIATEMENT depuis localStorage iframe
        const restored = loadFromLocalStorage();
        if (restored && Object.keys(restored).length > 0) {
            console.log('✅ Données restaurées depuis localStorage iframe:', Object.keys(restored).length, 'clés');
            console.log('📊 lesson_status restauré:', restored['cmi.core.lesson_status']);
            progressData = { ...progressData, ...restored };
            lastSavedData = { ...restored };
        } else {
            console.log('📭 Pas de données dans localStorage iframe - nouveau cours');
        }
        
        // Initialiser les valeurs de base si nécessaire
        if (!progressData['cmi.core.student_id']) {
            progressData['cmi.core.student_id'] = currentUserId;
        }
        if (!progressData['cmi.core.student_name']) {
            progressData['cmi.core.student_name'] = 'Étudiant Q1';
        }
        
        console.log('📊 progressData prêt avec', Object.keys(progressData).length, 'clés');
        console.log('📊 lesson_status avant publication API:', progressData['cmi.core.lesson_status']);
        
        // ⚠️ NETTOYER toute API existante AVANT !
        delete window.API;
        delete window.API_1484_11;
        console.log('🧹 APIs existantes supprimées');
        
        // MAINTENANT créer et publier l'API - les données sont déjà là !
        scormAPI = createAdaptSCORMAPI();
        window.API = scormAPI;
        window.API_1484_11 = scormAPI; // Pour SCORM 2004 aussi
        console.log('✅ window.API publié avec données prêtes');
        console.log('✅ API type:', typeof window.API, window.API);
        
        // Signaler au parent
        sendToParent('api_detected', { 
            version: '1.2',
            simulated: true,
            optimized: true,
            course: 'Q1 Adapt'
        });
        
        // Démarrer l'auto-sauvegarde
        startAutoSave();
        
        console.log('🎯 SCORM Bridge Q1 Adapt initialisé');
        sendToParent('bridge_ready', { 
            message: 'Bridge SCORM Q1 Adapt prêt',
            userId: currentUserId
        });
    }
    
    // ========================================
    // SAUVEGARDE AUTOMATIQUE ADAPTÉE
    // ========================================
    
    function startAutoSave() {
        // Auto-sauvegarde légère toutes les 5 secondes avec lecture directe depuis Adapt
        stopAutoSave(); // Éviter les doublons
        
        autoSaveTimer = setInterval(() => {
            // ⚠️ NOUVEAU : Lire DIRECTEMENT depuis le wrapper Adapt au lieu d'attendre qu'il appelle notre API
            if (window.API && window.API.LMSGetValue) {
                console.log('🔄 Auto-sauvegarde Q1 - Lecture depuis Adapt...');
                
                // Lire les valeurs importantes directement depuis Adapt
                const adaptData = {
                    'cmi.core.student_id': window.API.LMSGetValue('cmi.core.student_id'),
                    'cmi.core.student_name': window.API.LMSGetValue('cmi.core.student_name'),
                    'cmi.core.lesson_status': window.API.LMSGetValue('cmi.core.lesson_status'),
                    'cmi.core.lesson_location': window.API.LMSGetValue('cmi.core.lesson_location'),
                    'cmi.suspend_data': window.API.LMSGetValue('cmi.suspend_data'),
                    'cmi.core.score.raw': window.API.LMSGetValue('cmi.core.score.raw')
                };
                
                console.log('📊 Données lues depuis Adapt:', adaptData['cmi.core.lesson_status']);
                
                // Mettre à jour progressData avec les vraies valeurs
                progressData = { ...progressData, ...adaptData };
                
                const dataStr = JSON.stringify(adaptData);
                const lastStr = JSON.stringify(lastSavedData);
                
                // Sauvegarder si changement
                if (dataStr !== lastStr) {
                    console.log('💾 Changement détecté, sauvegarde...');
                    saveToLocalStorage(progressData);
                    lastSavedData = { ...adaptData };
                    
                    // Notifier le parent
                    sendToParent('auto_save_request', {
                        data: progressData,
                        dataCount: Object.keys(progressData).length
                    });
                }
            }
        }, 5000); // 5 secondes au lieu de 30
        
        console.log('✅ Auto-sauvegarde Q1 activée (5s avec lecture Adapt)');
    }
    
    function stopAutoSave() {
        if (autoSaveTimer) {
            clearInterval(autoSaveTimer);
            autoSaveTimer = null;
            console.log('⏹️ Sauvegarde automatique Q1 arrêtée');
        }
    }
    
    // ========================================
    // ÉVÉNEMENTS NAVIGATEUR
    // ========================================
    
    // Écouter les messages du parent
    window.addEventListener('message', (event) => {
        if (event.data && event.data.type === 'parent_userid_response') {
            console.log('🆔 Réception userId du parent:', event.data.userId);
            
            // Utiliser l'userId du parent
            if (event.data.userId) {
                currentUserId = event.data.userId;
                localStorage.setItem(CONFIG.userIdKey, currentUserId);
                console.log('✅ userId synchronisé avec parent:', currentUserId);
            }
            
            // Signaler que l'userId a été reçu
            window._parentUserIdReceived = true;
        } else if (event.data && event.data.type === 'parent_request') {
            console.log('📨 Demande du parent:', event.data.action);
            
            if (event.data.action === 'sendAllData') {
                // Envoyer toutes les données au parent
                sendToParent('all_data_response', progressData);
                console.log('📤 Données envoyées au parent:', Object.keys(progressData).length, 'clés');
            }
        } else if (event.data && event.data.type === 'parent_restore_data') {
            console.log('📥 Restauration des données depuis le parent');
            
            if (event.data.data && Object.keys(event.data.data).length > 0) {
                // ⚠️ PROTECTION : Comparer les statuts avant d'écraser !
                const currentStatus = progressData['cmi.core.lesson_status'];
                const parentStatus = event.data.data['cmi.core.lesson_status'];
                
                const statusPriority = {
                    'not attempted': 0,
                    'incomplete': 1,
                    'browsed': 2,
                    'completed': 3,
                    'passed': 4,
                    'failed': 3
                };
                
                const currentPriority = statusPriority[currentStatus] || 0;
                const parentPriority = statusPriority[parentStatus] || 0;
                
                // Si le statut actuel est meilleur, NE PAS écraser !
                if (currentPriority >= 3 && parentPriority < currentPriority) {
                    console.log('🛡️ PROTECTION : Conservation du statut local', currentStatus, 'au lieu de', parentStatus);
                    console.log('📊 lesson_status CONSERVÉ:', currentStatus);
                } else {
                    // Fusionner les données reçues du parent
                    progressData = { ...progressData, ...event.data.data };
                    lastSavedData = { ...event.data.data };
                    
                    // Sauvegarder en localStorage iframe
                    saveToLocalStorage(progressData);
                    
                    console.log('✅ Données restaurées depuis parent:', Object.keys(event.data.data).length, 'clés');
                    console.log('📊 lesson_status restauré:', progressData['cmi.core.lesson_status']);
                }
            } else {
                console.log('📭 Aucune donnée reçue du parent');
            }
            
            // Signaler que les données du parent ont été reçues (optionnel maintenant)
            window._parentDataReceived = true;
        } else if (event.data && event.data.type === 'debug') {
            console.log('🔍 Debug demandé par le parent');
            console.log('📊 Données actuelles:', progressData);
            console.log('📋 Nombre de clés:', Object.keys(progressData).length);
            sendToParent('debug_response', {
                dataCount: Object.keys(progressData).length,
                data: progressData,
                userId: currentUserId,
                config: CONFIG
            });
        }
    });

    // Sauvegarder avant fermeture
    window.addEventListener('beforeunload', () => {
        console.log('💾 Sauvegarde Q1 avant fermeture...');
        stopAutoSave();
        saveToLocalStorage(progressData);
        
        // Notifier le parent pour sauvegarder en BDD
        sendToParent('final_save', {
            data: progressData,
            reason: 'beforeunload'
        });
    });
    
    // Sauvegarder quand l'iframe perd le focus
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden' && Object.keys(progressData).length > 0) {
            console.log('💾 Sauvegarde Q1 (visibilité cachée)...');
            saveToLocalStorage(progressData);
            
            sendToParent('visibility_save', {
                data: progressData,
                reason: 'hidden'
            });
        }
    });
    
    // ========================================
    // DÉMARRAGE
    // ========================================
    
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initializeSCORM);
    } else {
        initializeSCORM();
    }
    
    // Exposer pour debug
    window.SCORMBridge = {
        saveProgress,
        restoreProgress,
        getCurrentData: () => {
            console.log('📊 DONNÉES SCORM ACTUELLES:', progressData);
            console.log('📋 Nombre de clés:', Object.keys(progressData).length);
            return progressData;
        },
        forceLocalSave: () => {
            const result = saveToLocalStorage(progressData);
            console.log('💾 Sauvegarde localStorage forcée:', result);
            return result;
        },
        forceDBSave: async () => {
            const result = await saveToDB(progressData);
            console.log('💾 Sauvegarde BDD forcée:', result);
            return result;
        },
        getConfig: () => CONFIG,
        getAPI: () => scormAPI,
        debugInfo: () => {
            console.log('🔍 INFO DEBUG SCORM:');
            console.log('- User ID:', currentUserId);
            console.log('- Course ID:', CONFIG.courseId);
            console.log('- API disponible:', !!scormAPI);
            console.log('- Données:', Object.keys(progressData).length, 'clés');
            console.log('- Dernière sauvegarde:', lastSavedTime);
            console.log('- Config:', CONFIG);
        }
    };
    
})();
