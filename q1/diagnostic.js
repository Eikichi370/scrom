/**
 * Outil de diagnostic SCORM pour Q1
 * Vérifier localStorage et base de données
 */

console.log('🔍 DIAGNOSTIC SCORM Q1');
console.log('====================');

const http = require('http');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

// Vérifier la base de données
function checkDatabase() {
    console.log('\n📊 VÉRIFICATION BASE DE DONNÉES:');
    console.log('--------------------------------');
    
    const dbPath = path.join(__dirname, 'scorm_progress.db');
    const db = new sqlite3.Database(dbPath);
    
    // Lister toutes les entrées
    db.all('SELECT * FROM scorm_progress ORDER BY updated_at DESC', [], (err, rows) => {
        if (err) {
            console.error('❌ Erreur lecture BDD:', err.message);
        } else if (rows.length === 0) {
            console.log('⚠️ Aucune donnée trouvée en BDD');
        } else {
            console.log(`✅ ${rows.length} entrée(s) trouvée(s) en BDD:`);
            rows.forEach((row, index) => {
                console.log(`\n📝 Entrée ${index + 1}:`);
                console.log(`   👤 User: ${row.user_id}`);
                console.log(`   📚 Course: ${row.course_id}`);
                console.log(`   📊 Status: ${row.lesson_status}`);
                console.log(`   📍 Location: ${row.lesson_location}`);
                console.log(`   🎯 Score: ${row.score_raw}`);
                console.log(`   ⏱️ Session: ${row.session_time}`);
                console.log(`   📅 Mis à jour: ${row.updated_at}`);
                
                // Afficher les données complètes si disponibles
                if (row.all_data) {
                    try {
                        const allData = JSON.parse(row.all_data);
                        const keys = Object.keys(allData);
                        console.log(`   📋 Données SCORM: ${keys.length} clés`);
                        if (keys.length > 0) {
                            console.log(`   🔑 Clés: ${keys.slice(0, 5).join(', ')}${keys.length > 5 ? '...' : ''}`);
                        }
                    } catch (e) {
                        console.log('   ⚠️ Données all_data corrompues');
                    }
                }
            });
        }
        
        db.close();
        checkAPI();
    });
}

// Vérifier l'API
function checkAPI() {
    console.log('\n🌐 VÉRIFICATION API:');
    console.log('-------------------');
    
    const options = {
        hostname: 'localhost',
        port: 8000,
        path: '/api/scorm/progress',
        method: 'GET'
    };
    
    const req = http.request(options, (res) => {
        let data = '';
        
        res.on('data', (chunk) => {
            data += chunk;
        });
        
        res.on('end', () => {
            if (res.statusCode === 200) {
                try {
                    const result = JSON.parse(data);
                    console.log(`✅ API répond: ${result.progress_list.length} entrée(s)`);
                    
                    if (result.progress_list.length > 0) {
                        console.log('\n📋 Dernières entrées API:');
                        result.progress_list.slice(0, 3).forEach((entry, i) => {
                            console.log(`   ${i + 1}. ${entry.user_id} - ${entry.lesson_status} (${entry.updated_at})`);
                        });
                    }
                } catch (e) {
                    console.log('❌ Réponse API invalide');
                }
            } else {
                console.log(`❌ API erreur: ${res.statusCode}`);
            }
            
            console.log('\n🔧 DIAGNOSTIC TERMINÉ');
            console.log('====================');
            showInstructions();
        });
    });
    
    req.on('error', (err) => {
        console.log('❌ Serveur non accessible');
        console.log('⚠️ Démarrez le serveur avec: npm start');
        showInstructions();
    });
    
    req.end();
}

function showInstructions() {
    console.log('\n💡 INSTRUCTIONS DE DEBUG:');
    console.log('-------------------------');
    console.log('1. Ouvrez la console navigateur (F12)');
    console.log('2. Allez dans l\'onglet Application > Local Storage');
    console.log('3. Cherchez la clé: scorm_progress_q1');
    console.log('4. Dans la console, tapez: SCORMBridge.getCurrentData()');
    console.log('5. Pour forcer une sauvegarde: SCORMBridge.saveProgress()');
    console.log('\n🌐 URLs à tester:');
    console.log('- Cours: http://localhost:8000');
    console.log('- Interface: http://localhost:8000/../index.html');
    console.log('- API: http://localhost:8000/api/scorm/progress');
}

// Démarrer le diagnostic
checkDatabase();
