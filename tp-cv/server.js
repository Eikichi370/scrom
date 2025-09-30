const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 8000;

// Middleware CORS pour autoriser l'iframe
app.use(cors({
    origin: '*',
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['X-Requested-With', 'Content-Type', 'Accept']
}));

// Headers personnalisés pour iframe
app.use((req, res, next) => {
    res.setHeader('X-Frame-Options', 'ALLOWALL');
    res.setHeader('Access-Control-Allow-Origin', '*');
    next();
});

// Route pour scorm_bridge.js
app.get('/scorm_bridge.js', (req, res) => {
    const bridgePath = path.join(__dirname, 'scorm_bridge.js');
    
    if (fs.existsSync(bridgePath)) {
        res.setHeader('Content-Type', 'application/javascript');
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
        <p><a href="/">Retourner à l'accueil</a></p>
    `);
});

// Démarrer le serveur
app.listen(PORT, '0.0.0.0', () => {
    console.log('================================');
    console.log('🚀 SERVEUR TP-CV AVEC NODE.JS');
    console.log('================================');
    console.log(`✅ Port: ${PORT}`);
    console.log(`✅ URL: http://localhost:${PORT}`);
    console.log('================================');
    console.log('🛑 Ctrl+C pour arrêter');
});

// Gestion propre de l'arrêt
process.on('SIGINT', () => {
    console.log('\n🛑 Serveur arrêté proprement');
    process.exit(0);
});
