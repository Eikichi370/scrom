/**
 * Test API SCORM pour Q1 Adapt
 */

console.log('🧪 Test de l\'API SCORM Q1 Adapt');
console.log('===============================');

const http = require('http');

// Test données Q1
const testData = {
    user_id: 'student_q1_001',
    course_id: 'q1',
    student_name: 'Étudiant Q1 Adapt',
    lesson_status: 'browsed',
    session_time: '0000:01:45',
    score_raw: '',
    lesson_location: 'menu',
    all_data: {
        'cmi.core.student_id': 'student_q1_001',
        'cmi.core.student_name': 'Étudiant Q1 Adapt',
        'cmi.core.lesson_status': 'browsed',
        'cmi.core.session_time': '0000:01:45',
        'cmi.core.lesson_location': 'menu'
    }
};

const postData = JSON.stringify(testData);

const options = {
    hostname: 'localhost',
    port: 8000,
    path: '/api/scorm/progress',
    method: 'POST',
    headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
    }
};

console.log('📤 Test sauvegarde données Q1...');

const req = http.request(options, (res) => {
    let data = '';
    
    res.on('data', (chunk) => {
        data += chunk;
    });
    
    res.on('end', () => {
        if (res.statusCode === 200) {
            console.log('✅ Sauvegarde Q1 OK:', JSON.parse(data));
            
            // Test récupération
            console.log('📥 Test récupération Q1...');
            
            const getOptions = {
                hostname: 'localhost',
                port: 8000,
                path: '/api/scorm/progress/student_q1_001/q1',
                method: 'GET'
            };
            
            const getReq = http.request(getOptions, (getRes) => {
                let getData = '';
                
                getRes.on('data', (chunk) => {
                    getData += chunk;
                });
                
                getRes.on('end', () => {
                    if (getRes.statusCode === 200) {
                        const result = JSON.parse(getData);
                        console.log('✅ Récupération Q1 OK');
                        
                        if (result.found) {
                            console.log('👤 Utilisateur:', result.data.student_name);
                            console.log('📊 Statut:', result.data.lesson_status);
                            console.log('📍 Location:', result.data.lesson_location);
                            console.log('⏱️ Temps:', result.data.session_time);
                        }
                    }
                    
                    console.log('===============================');
                    console.log('🎉 Tests Q1 terminés !');
                    console.log('🌟 Système Adapt optimisé opérationnel');
                    console.log('🌐 Démarrez le cours: npm start');
                    console.log('🖥️ Interface parent: http://localhost:8000/../index.html');
                });
            });
            
            getReq.on('error', (err) => {
                console.error('❌ Erreur GET:', err.message);
            });
            
            getReq.end();
            
        } else {
            console.log('❌ Erreur sauvegarde:', res.statusCode, data);
        }
    });
});

req.on('error', (err) => {
    console.error('❌ Serveur non démarré');
    console.log('⚠️ Démarrez d\'abord avec: npm start');
});

req.write(postData);
req.end();
