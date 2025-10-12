/**
 * Moniteur en temps réel des données SCORM
 * Surveille les changements en BDD
 */

const sqlite3 = require('sqlite3').verbose();
const path = require('path');

console.log('🔍 MONITEUR SCORM Q1 - Temps Réel');
console.log('=================================');
console.log('Surveillance des changements en base de données...');
console.log('Appuyez sur Ctrl+C pour arrêter\n');

const dbPath = path.join(__dirname, 'scorm_progress.db');
let lastCount = 0;
let lastUpdate = '';

function checkChanges() {
    const db = new sqlite3.Database(dbPath);
    
    db.get('SELECT COUNT(*) as count, MAX(updated_at) as last_update FROM scorm_progress', [], (err, row) => {
        if (err) {
            console.error('❌ Erreur BDD:', err.message);
        } else {
            const count = row.count || 0;
            const lastUpdateTime = row.last_update || '';
            
            if (count !== lastCount || lastUpdateTime !== lastUpdate) {
                const timestamp = new Date().toLocaleTimeString();
                console.log(`[${timestamp}] 📊 Changement détecté: ${count} entrée(s) (dernière: ${lastUpdateTime})`);
                
                if (count > lastCount) {
                    // Nouvelle entrée, afficher les détails
                    db.get('SELECT * FROM scorm_progress ORDER BY updated_at DESC LIMIT 1', [], (err, latest) => {
                        if (!err && latest) {
                            console.log(`   📝 User: ${latest.user_id}`);
                            console.log(`   📊 Status: ${latest.lesson_status}`);
                            console.log(`   📍 Location: ${latest.lesson_location}`);
                            console.log(`   🎯 Score: ${latest.score_raw}`);
                            console.log(`   ⏱️ Session: ${latest.session_time}`);
                            
                            if (latest.all_data) {
                                try {
                                    const allData = JSON.parse(latest.all_data);
                                    console.log(`   📋 Données SCORM: ${Object.keys(allData).length} clés`);
                                } catch (e) {
                                    console.log('   ⚠️ Données corrompues');
                                }
                            }
                            console.log('');
                        }
                    });
                }
                
                lastCount = count;
                lastUpdate = lastUpdateTime;
            }
        }
        
        db.close();
    });
}

// Vérifier toutes les 2 secondes
setInterval(checkChanges, 2000);

// Vérification initiale
checkChanges();

console.log('💡 Instructions:');
console.log('1. Ouvrez le cours: http://localhost:8000');
console.log('2. Naviguez dans le cours, répondez aux questions');
console.log('3. Observez les changements ici en temps réel');
console.log('4. Dans la console navigateur, tapez: SCORMBridge.debugInfo()');
console.log('');
