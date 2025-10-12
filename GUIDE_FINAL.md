#  Guide Final - Système SCORM Fonctionnel pour recuperer les données

---

##  **DÉMARRAGE RAPIDE**

### **1. Lancer le serveur TP-CV :**
```bash
cd tp-cv
npm start
```

### **2. Ouvrir l'interface :**
- Ouvrez `index.html` dans votre navigateur
- L'iframe du TP-CV se charge automatiquement
- Les données SCORM sont capturées en temps réel

---

##   **UTILISATION - EXPORT DES DONNÉES**

### **Workflow complet :**

1. **👤 Utilisateur utilise le TP-CV** (navigue, clique, répond)
2. **📊 Données capturées automatiquement** (visible dans "Journal d'Activité")
3. **🔍 Vérifier les données** : Cliquez "📊 Voir Données"
4. **📦 Exporter pour BDD** : Cliquez "📦 Exporter Données"
5. **📋 JSON copié automatiquement** dans le presse-papier

### **Format JSON exporté :**
```json
{
  "timestamp": "2025-09-30T23:39:38.787Z",
  "user_id": "sam.surname@example.org",
  "student_name": "Surname, Sam",
  "lesson_status": "incomplete", 
  "session_time": "0000:00:45.67",
  "score_raw": null,
  "suspend_data": "{\"a11y\":false,\"lang\":\"en\",\"progression\":...}",
  "all_scorm_data": { /* toutes les données SCORM */ }
}
```

---

##   **STRUCTURE FINALE DU PROJET**

```
📁 Projet SCORM/
├── index.html                    # Interface principale
├── js/main.js                   # Script de capture/export
├── tp-cv/                       # Dossier du cours
│   ├── server.js               # ✅ Serveur Node.js/Express
│   ├── package.json            # ✅ Configuration npm
│   ├── scorm_bridge.js         # ✅ Bridge SCORM
│   ├── node_modules/           # ✅ Dépendances npm
│   └── ... (fichiers du TP-CV)
└── GUIDE_FINAL.md               # Guide complet
```

---

##   **FONCTIONNALITÉS DISPONIBLES**

### **Interface :**
- **📦 Exporter Données** : JSON prêt pour BDD
- **📊 Voir Données** : Affichage console des données capturées
- **🔗 Nouvel Onglet** : Ouvrir le TP-CV directement
- **🔄 Recharger** : Recharger l'iframe
- **🗑️ Reset** : Vider les données (nouveau cours)

---

##   **POUR AJOUTER UN NOUVEAU COURS**

1. **Copiez** le dossier de votre nouveau cours
2. **Copiez** `server.js`, `package.json`, `scorm_bridge.js` dedans
3. **Lancez** `npm install && npm start` (sur un port différent)
4. **Changez** l'iframe dans `index.html` vers le nouveau port