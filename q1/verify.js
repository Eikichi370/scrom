/**
 * Script de vérification - Système SCORM Q1
 * Vérifie que tout est en ordre après les corrections
 */

const fs = require('fs');
const path = require('path');

console.log('🔍 VÉRIFICATION SYSTÈME SCORM Q1');
console.log('================================\n');

let allGood = true;

// 1. Vérifier l'existence des fichiers critiques
console.log('📁 Vérification des fichiers...');
const criticalFiles = [
    'server.js',
    'scorm_bridge.js',
    'index.html',
    '../index.html',
    '../js/main.js',
    'package.json'
];

criticalFiles.forEach(file => {
    const filePath = path.join(__dirname, file);
    if (fs.existsSync(filePath)) {
        console.log(`   ✅ ${file}`);
    } else {
        console.log(`   ❌ ${file} - MANQUANT !`);
        allGood = false;
    }
});

// 2. Vérifier le package.json
console.log('\n📦 Vérification des dépendances...');
const packagePath = path.join(__dirname, 'package.json');
if (fs.existsSync(packagePath)) {
    const pkg = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
    const requiredDeps = ['express', 'cors', 'sqlite3'];
    
    requiredDeps.forEach(dep => {
        if (pkg.dependencies && pkg.dependencies[dep]) {
            console.log(`   ✅ ${dep}`);
        } else {
            console.log(`   ❌ ${dep} - MANQUANT ! Exécutez: npm install`);
            allGood = false;
        }
    });
} else {
    console.log('   ❌ package.json non trouvé');
    allGood = false;
}

// 3. Vérifier le scorm_bridge.js
console.log('\n🌉 Vérification du bridge SCORM...');
const bridgePath = path.join(__dirname, 'scorm_bridge.js');
if (fs.existsSync(bridgePath)) {
    const bridgeContent = fs.readFileSync(bridgePath, 'utf8');
    
    // Vérifier que les sauvegardes sont activées
    if (bridgeContent.includes('startAutoSave()')) {
        console.log('   ✅ Auto-sauvegarde présente');
    } else {
        console.log('   ⚠️ Auto-sauvegarde potentiellement absente');
    }
    
    // Vérifier que l'API SCORM est créée
    if (bridgeContent.includes('createAdaptSCORMAPI')) {
        console.log('   ✅ API SCORM simulée présente');
    } else {
        console.log('   ❌ API SCORM manquante');
        allGood = false;
    }
    
    // Vérifier les gestionnaires d'événements
    if (bridgeContent.includes('beforeunload') && bridgeContent.includes('visibilitychange')) {
        console.log('   ✅ Gestionnaires d\'événements présents');
    } else {
        console.log('   ⚠️ Certains gestionnaires d\'événements manquent');
    }
}

// 4. Vérifier le main.js parent
console.log('\n👨‍👩‍👧 Vérification du fichier parent...');
const mainPath = path.join(__dirname, '..', 'js', 'main.js');
if (fs.existsSync(mainPath)) {
    const mainContent = fs.readFileSync(mainPath, 'utf8');
    
    // Vérifier les gestionnaires de messages
    const requiredHandlers = [
        'auto_save_request',
        'final_save',
        'visibility_save',
        'committed',
        'finished'
    ];
    
    requiredHandlers.forEach(handler => {
        if (mainContent.includes(`case '${handler}':`)) {
            console.log(`   ✅ Gestionnaire ${handler}`);
        } else {
            console.log(`   ❌ Gestionnaire ${handler} manquant`);
            allGood = false;
        }
    });
} else {
    console.log('   ❌ main.js non trouvé');
    allGood = false;
}

// 5. Vérifier la configuration du serveur
console.log('\n🖥️  Vérification de la configuration serveur...');
const serverPath = path.join(__dirname, 'server.js');
if (fs.existsSync(serverPath)) {
    const serverContent = fs.readFileSync(serverPath, 'utf8');
    
    if (serverContent.includes('cors')) {
        console.log('   ✅ CORS configuré');
    } else {
        console.log('   ⚠️ CORS potentiellement manquant');
    }
    
    if (serverContent.includes('/api/scorm/progress')) {
        console.log('   ✅ API SCORM configurée');
    } else {
        console.log('   ❌ API SCORM manquante');
        allGood = false;
    }
    
    if (serverContent.includes('sqlite3')) {
        console.log('   ✅ SQLite configuré');
    } else {
        console.log('   ❌ SQLite non configuré');
        allGood = false;
    }
}

// 6. Vérifier les permissions de la BDD
console.log('\n💾 Vérification de la base de données...');
const dbPath = path.join(__dirname, 'scorm_progress.db');
if (fs.existsSync(dbPath)) {
    console.log('   ✅ Base de données existe');
    
    // Vérifier la taille
    const stats = fs.statSync(dbPath);
    console.log(`   📊 Taille: ${stats.size} octets`);
} else {
    console.log('   ⚠️ Base de données sera créée au premier démarrage');
}

// Résultat final
console.log('\n================================');
if (allGood) {
    console.log('✅ TOUS LES TESTS PASSÉS !');
    console.log('\n🚀 Prêt à démarrer:');
    console.log('   npm start');
    console.log('\n📖 Puis ouvrir dans le navigateur:');
    console.log('   ../index.html');
} else {
    console.log('❌ CERTAINS TESTS ONT ÉCHOUÉ');
    console.log('\n🔧 Veuillez corriger les problèmes ci-dessus');
    console.log('📖 Consultez GUIDE_CORRECTION.md pour plus d\'infos');
}
console.log('================================\n');

// 7. Afficher les prochaines étapes
console.log('📝 PROCHAINES ÉTAPES:');
console.log('   1. Démarrez le serveur: npm start');
console.log('   2. Ouvrez ../index.html dans un navigateur');
console.log('   3. Vérifiez qu\'il n\'y a pas de rafraîchissements');
console.log('   4. Testez la capture des données SCORM');
console.log('   5. Vérifiez la persistance (F5 puis console)');
console.log('\n💡 COMMANDES UTILES:');
console.log('   node verify.js      - Ce script');
console.log('   node monitor.js     - Surveiller la BDD en temps réel');
console.log('   node diagnostic.js  - Diagnostic complet');
console.log('   node test-api.js    - Tester l\'API SCORM');

process.exit(allGood ? 0 : 1);

