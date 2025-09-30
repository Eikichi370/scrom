/**
 * Bridge SCORM simplifié pour capture des données
 * Version focalisée sur l'export pour le collègue
 */

(function() {
    'use strict';
    
    console.log('🌉 SCORM Bridge simplifié activé');
    
    // Fonction pour envoyer des données à la page parent
    function sendToParent(type, data) {
        try {
            window.parent.postMessage({
                type: 'scorm',
                subtype: type,
                data: data,
                timestamp: new Date().getTime()
            }, '*'); // Accepter toute origine pour développement local
            
            console.log('📤 Données envoyées au parent:', type, data);
        } catch (error) {
            console.log('❌ Erreur envoi parent:', error.message);
        }
    }
    
    // Attendre que SCORM soit disponible
    function waitForSCORM() {
        const checkSCORM = () => {
            if (window.API || window.API_1484_11) {
                console.log('✅ SCORM API détectée');
                initSCORMBridge();
                return true;
            }
            return false;
        };
        
        // Vérifier immédiatement
        if (checkSCORM()) return;
        
        // Sinon attendre
        const interval = setInterval(() => {
            if (checkSCORM()) {
                clearInterval(interval);
            }
        }, 100);
        
        // Timeout après 10 secondes
        setTimeout(() => {
            clearInterval(interval);
            console.log('⏰ Timeout SCORM API - Pas de SCORM détecté');
        }, 10000);
    }
    
    // Initialiser le bridge SCORM
    function initSCORMBridge() {
        const api = window.API || window.API_1484_11;
        
        if (!api) {
            console.log('❌ Aucune API SCORM trouvée');
            return;
        }
        
        console.log('🔗 Initialisation du bridge SCORM simplifié');
        sendToParent('api_detected', { version: window.API ? '1.2' : '2004' });
        
        // Hook sur LMSInitialize
        const originalInitialize = api.LMSInitialize || api.Initialize;
        if (originalInitialize) {
            const hookedInitialize = function() {
                const result = originalInitialize.apply(api, arguments);
                console.log('🚀 SCORM Initialisé');
                sendToParent('initialized', { success: result });
                
                // Envoyer les données initiales
                setTimeout(sendInitialData, 200);
                
                return result;
            };
            
            if (api.LMSInitialize) api.LMSInitialize = hookedInitialize;
            if (api.Initialize) api.Initialize = hookedInitialize;
        }
        
        // Hook sur LMSSetValue
        const originalSetValue = api.LMSSetValue || api.SetValue;
        if (originalSetValue) {
            const hookedSetValue = function(key, value) {
                const result = originalSetValue.apply(api, arguments);
                console.log('📝 SCORM Set:', key, '=', value);
                
                // Envoyer immédiatement chaque changement
                sendToParent('data_set', { key: key, value: value });
                
                return result;
            };
            
            if (api.LMSSetValue) api.LMSSetValue = hookedSetValue;
            if (api.SetValue) api.SetValue = hookedSetValue;
        }
        
        // Hook sur LMSCommit
        const originalCommit = api.LMSCommit || api.Commit;
        if (originalCommit) {
            const hookedCommit = function() {
                const result = originalCommit.apply(api, arguments);
                console.log('💾 SCORM Commit');
                sendToParent('committed', { success: result });
                
                // Envoyer toutes les données après commit
                setTimeout(sendAllData, 100);
                
                return result;
            };
            
            if (api.LMSCommit) api.LMSCommit = hookedCommit;
            if (api.Commit) api.Commit = hookedCommit;
        }
    }
    
    // Envoyer les données initiales
    function sendInitialData() {
        const api = window.API || window.API_1484_11;
        if (!api) return;
        
        const getData = api.LMSGetValue || api.GetValue;
        if (!getData) return;
        
        const initialKeys = [
            'cmi.core.student_id',
            'cmi.core.student_name',
            'cmi.core.lesson_status',
            'cmi.core.lesson_location',
            'cmi.core.score.raw',
            'cmi.core.session_time'
        ];
        
        const data = {};
        initialKeys.forEach(key => {
            try {
                const value = getData.call(api, key);
                if (value !== undefined && value !== '') {
                    data[key] = value;
                }
            } catch (e) {
                // Ignorer les erreurs
            }
        });
        
        if (Object.keys(data).length > 0) {
            sendToParent('initial_data', data);
        }
    }
    
    // Envoyer toutes les données
    function sendAllData() {
        const api = window.API || window.API_1484_11;
        if (!api) return;
        
        const getData = api.LMSGetValue || api.GetValue;
        if (!getData) return;
        
        const allKeys = [
            'cmi.core.student_id',
            'cmi.core.student_name',
            'cmi.core.lesson_status',
            'cmi.core.lesson_location',
            'cmi.core.score.raw',
            'cmi.core.score.min',
            'cmi.core.score.max',
            'cmi.core.session_time',
            'cmi.core.total_time',
            'cmi.suspend_data',
            'cmi.core.exit'
        ];
        
        const data = {};
        allKeys.forEach(key => {
            try {
                const value = getData.call(api, key);
                if (value !== undefined && value !== '') {
                    data[key] = value;
                }
            } catch (e) {
                // Ignorer les erreurs
            }
        });
        
        if (Object.keys(data).length > 0) {
            sendToParent('all_data', data);
        }
    }
    
    // Démarrer quand le DOM est prêt
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', waitForSCORM);
    } else {
        waitForSCORM();
    }
    
    // Envoyer un ping à la page parent
    sendToParent('bridge_ready', { message: 'SCORM Bridge simplifié prêt' });
    
})();