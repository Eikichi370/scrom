# 📚 SCORM Adapt - Système de Sauvegarde

Intégration d'exercices Adapt Framework dans une iframe avec sauvegarde de progression.

## 🎯 Fonctionnalités

- ✅ Sauvegarde automatique dans localStorage iframe
- ✅ Sauvegarde optionnelle en base de données
- ✅ Restauration de la progression après refresh (F5)
- ✅ Support SCORM 1.2
- ✅ API REST pour persistence

## 📁 Structure

```
scrom/
├── index.html              # Page principale
├── js/
│   ├── main.js            # Logique parent
│   └── main_debug.js      # Outils de debug
├── q1/                    # Exercice Adapt Q1
│   ├── scorm_bridge.js   # Bridge SCORM (dans iframe)
│   ├── server.js         # Serveur Node.js + API
│   └── index.html        # Point d'entrée exercice
└── README.md
```

## 🚀 Démarrage

### 1. Lancer le serveur
```bash
cd q1
node server.js
```

### 2. Ouvrir l'application
```
http://localhost:8000/index.html
```

## 💾 Sauvegarde

### localStorage (Automatique)
- Sauvegarde immédiate pour `lesson_status` et `suspend_data`
- Clé : `scorm_progress_q1_1`
- Restauration au chargement

### Base de données (Optionnelle)
- SQLite via API REST
- Endpoint : `http://localhost:8000/api/scorm/progress`
- Sauvegarde automatique toutes les 30 secondes

## 🧪 Test de Restauration

1. Compléter l'exercice
2. Vérifier console : `course._isComplete: true`
3. Recharger la page (F5)
4. ✅ L'exercice doit rester à la fin (pas au début)

## 🔍 Debug

### Console iframe
```javascript
// Voir les données sauvegardées
localStorage.getItem('scorm_progress_q1_1')

// Voir l'état du cours
Adapt.course.get('_isComplete')
```

### Console parent
```javascript
// Voir toutes les données SCORM
getAllSCORMData()
```

## ⚙️ Configuration

`q1/scorm_bridge.js` :
```javascript
const CONFIG = {
    courseId: 'q1',
    storageKey: 'scorm_progress_q1_1',
    apiEndpoint: 'http://localhost:8000/api/scorm/progress',
    maxSaveFrequency: 1000  // ms entre sauvegardes
};
```

## 📊 Données SCORM Sauvegardées

- `cmi.core.student_id`
- `cmi.core.lesson_status` (incomplete, completed, browsed)
- `cmi.core.lesson_location`
- `cmi.suspend_data` (progression détaillée)
- `cmi.core.score.raw`
- Et autres données SCORM 1.2

## 🛠️ Technologies

- **Frontend** : Vanilla JavaScript
- **Framework e-learning** : Adapt Framework
- **Backend** : Node.js + Express
- **Base de données** : SQLite
- **Standard** : SCORM 1.2

## 📝 Notes

- L'exercice peut ne pas avoir de "page de félicitations"
- La complétion se vérifie par `lesson_status` et position dans le cours
- Les données sont sauvegardées **immédiatement** pour les clés critiques

## 🐛 Troubleshooting

### L'exercice recommence au début après F5
→ Vérifier les logs : `✅ Sauvegarde localStorage iframe OK`  
→ Vérifier localStorage : `localStorage.getItem('scorm_progress_q1_1')`

### Pas de sauvegarde visible
→ Ouvrir console iframe (clic droit sur iframe → Inspecter)  
→ Chercher : `💾 Sauvegarde FORCÉE`

### Serveur ne démarre pas
→ Vérifier le port 8000 : `netstat -ano | findstr :8000`  
→ Installer dépendances : `cd q1 && npm install`

## 📄 Licence

Projet interne

