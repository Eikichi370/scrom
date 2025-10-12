const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const sqlite3 = require('sqlite3').verbose();

const app = express();
const PORT = process.env.PORT || 8000;

// Configuration de la base de données SQLite
const dbPath = path.join(__dirname, 'scorm_progress.db');
const db = new sqlite3.Database(dbPath);

// Créer la table des avancements si elle n'existe pas
db.serialize(() => {
    db.run(`CREATE TABLE IF NOT EXISTS scorm_progress (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id TEXT NOT NULL,
        course_id TEXT NOT NULL,
        student_name TEXT,
        lesson_status TEXT,
        session_time TEXT,
        total_time TEXT,
        score_raw TEXT,
        score_min TEXT,
        score_max TEXT,
        lesson_location TEXT,
        suspend_data TEXT,
        exit_status TEXT,
        all_data TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, course_id)
    )`);
});

console.log('================================');
console.log('🚀 SERVEUR Q1 ADAPT SCORM');
console.log('================================');

// Middleware pour parser JSON
app.use(express.json());

// Middleware CORS pour autoriser l'iframe
app.use(cors({
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['X-Requested-With', 'Content-Type', 'Accept']
}));

// Headers personnalisés pour iframe
app.use((req, res, next) => {
    res.setHeader('X-Frame-Options', 'ALLOWALL');
    res.setHeader('Access-Control-Allow-Origin', '*');
    next();
});

// Routes API pour gérer les avancements SCORM

// Cache pour éviter les sauvegardes dupliquées
const saveCache = new Map();
const SAVE_COOLDOWN = 3000; // 3 secondes minimum entre deux sauvegardes identiques

// Sauvegarder l'avancement SCORM
app.post('/api/scorm/progress', (req, res) => {
    const {
        user_id,
        course_id = 'q1',
        student_name,
        lesson_status,
        session_time,
        total_time,
        score_raw,
        score_min,
        score_max,
        lesson_location,
        suspend_data,
        exit_status,
        all_data
    } = req.body;

    if (!user_id) {
        return res.status(400).json({ error: 'user_id est requis' });
    }

    // Créer une clé unique pour ce user/course
    const cacheKey = `${user_id}_${course_id}`;
    
    // Vérifier le cache pour éviter les sauvegardes trop fréquentes
    const now = Date.now();
    const cached = saveCache.get(cacheKey);
    
    if (cached) {
        const timeSinceLastSave = now - cached.timestamp;
        const dataStr = JSON.stringify(all_data);
        
        // Si les données n'ont pas changé ET que c'est trop récent, ignorer
        if (dataStr === cached.data && timeSinceLastSave < SAVE_COOLDOWN) {
            console.log(`[SCORM Q1] ⏭️ ${user_id} - Sauvegarde ignorée (cooldown ${Math.ceil((SAVE_COOLDOWN - timeSinceLastSave) / 1000)}s)`);
            return res.json({ success: true, cached: true });
        }
    }

    const query = `
        INSERT OR REPLACE INTO scorm_progress 
        (user_id, course_id, student_name, lesson_status, session_time, total_time, 
         score_raw, score_min, score_max, lesson_location, suspend_data, exit_status, 
         all_data, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
    `;

    db.run(query, [
        user_id, course_id, student_name, lesson_status, session_time, total_time,
        score_raw, score_min, score_max, lesson_location, suspend_data, exit_status,
        JSON.stringify(all_data)
    ], function(err) {
        if (err) {
            console.error('[DB ERROR]', err.message);
            return res.status(500).json({ error: 'Erreur sauvegarde BDD' });
        }
        
        // Mettre à jour le cache
        saveCache.set(cacheKey, {
            timestamp: now,
            data: JSON.stringify(all_data)
        });
        
        // Logging plus propre pour Adapt
        const logInfo = [];
        if (lesson_status) logInfo.push(`Status: ${lesson_status}`);
        if (lesson_location) logInfo.push(`Location: ${lesson_location}`);
        if (score_raw) logInfo.push(`Score: ${score_raw}`);
        
        console.log(`[SCORM Q1] ✅ ${user_id} - ${logInfo.join(', ')}`);
        res.json({ success: true, id: this.lastID });
    });
});

// Récupérer l'avancement SCORM
app.get('/api/scorm/progress/:user_id/:course_id?', (req, res) => {
    const { user_id, course_id = 'q1' } = req.params;
    
    const query = `
        SELECT * FROM scorm_progress 
        WHERE user_id = ? AND course_id = ?
        ORDER BY updated_at DESC LIMIT 1
    `;
    
    db.get(query, [user_id, course_id], (err, row) => {
        if (err) {
            console.error('[DB ERROR]', err.message);
            return res.status(500).json({ error: 'Erreur lecture BDD' });
        }
        
        if (!row) {
            return res.json({ found: false, data: null });
        }
        
        // Parser les données JSON
        try {
            row.all_data = row.all_data ? JSON.parse(row.all_data) : {};
        } catch (parseErr) {
            console.error('[JSON PARSE ERROR]', parseErr.message);
            row.all_data = {};
        }
        
        console.log(`[SCORM Q1] 📖 ${user_id} - Status: ${row.lesson_status}`);
        res.json({ found: true, data: row });
    });
});

// Lister tous les avancements
app.get('/api/scorm/progress', (req, res) => {
    const query = `
        SELECT user_id, course_id, student_name, lesson_status, 
               score_raw, lesson_location, updated_at, created_at
        FROM scorm_progress 
        ORDER BY updated_at DESC
    `;
    
    db.all(query, [], (err, rows) => {
        if (err) {
            console.error('[DB ERROR]', err.message);
            return res.status(500).json({ error: 'Erreur lecture BDD' });
        }
        
        res.json({ progress_list: rows });
    });
});

// Route pour scorm_bridge.js
app.get('/scorm_bridge.js', (req, res) => {
    // MODE DEBUG: Utiliser le bridge minimal pour identifier le problème
    const useminimal = req.query.minimal === 'true';
    const bridgePath = useminimal ? 
        path.join(__dirname, 'scorm_bridge_minimal.js') :
        path.join(__dirname, 'scorm_bridge.js');
    
    console.log(`📦 Chargement bridge: ${useminimal ? 'MINIMAL' : 'NORMAL'}`);
    
    if (fs.existsSync(bridgePath)) {
        res.setHeader('Content-Type', 'application/javascript');
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.sendFile(bridgePath);
    } else {
        res.status(404).send('Bridge SCORM non trouvé');
    }
});

// Middleware pour injecter le bridge dans les fichiers HTML
app.use((req, res, next) => {
    // Si c'est un fichier HTML ou la racine
    if (req.path.endsWith('.html') || req.path === '/') {
        const filePath = req.path === '/' ? 
            path.join(__dirname, 'index.html') : 
            path.join(__dirname, req.path);
        
        if (fs.existsSync(filePath)) {
            fs.readFile(filePath, 'utf8', (err, data) => {
                if (err) {
                    return next();
                }
                
                // Injecter le script bridge avant </body>
                const bridgeScript = '<script src="/scorm_bridge.js"></script>';
                const modifiedData = data.replace('</body>', bridgeScript + '</body>');
                
                res.setHeader('Content-Type', 'text/html; charset=utf-8');
                res.send(modifiedData);
            });
        } else {
            next();
        }
    } else {
        next();
    }
});

// Servir les fichiers statiques
app.use(express.static(__dirname));

// Gestion des erreurs
app.use((err, req, res, next) => {
    console.error('Erreur serveur:', err.message);
    res.status(500).send('Erreur interne du serveur');
});

// Route 404
app.use((req, res) => {
    res.status(404).send(`
        <h1>404 - Fichier non trouvé</h1>
        <p>Le fichier <code>${req.path}</code> n'existe pas.</p>
        <p><a href="/">Retourner au cours Q1</a></p>
    `);
});

// Démarrer le serveur
app.listen(PORT, '0.0.0.0', () => {
    console.log(`✅ Port: ${PORT}`);
    console.log(`✅ URL: http://localhost:${PORT}`);
    console.log(`✅ Base de données: ${dbPath}`);
    console.log('✅ API SCORM: /api/scorm/progress');
    console.log('✅ Persistance: BDD + localStorage');
    console.log('✅ Mode: Adapt SCORM optimisé');
    console.log('================================');
    console.log('🛑 Ctrl+C pour arrêter');
});

// Gestion propre de l'arrêt
process.on('SIGINT', () => {
    console.log('\n🛑 Fermeture de la base de données...');
    db.close((err) => {
        if (err) {
            console.error('Erreur fermeture DB:', err.message);
        } else {
            console.log('✅ Base de données fermée');
        }
        console.log('🛑 Serveur Q1 arrêté proprement');
        process.exit(0);
    });
});
