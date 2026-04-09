const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());

// Frontend ausliefern
app.use(express.static(path.join(__dirname, 'public')));

// Datenbankverbindung
const dbConfig = {
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'catuser',
    password: process.env.DB_PASSWORD || 'catpassword',
    database: process.env.DB_NAME || 'diabetes_app'
};

// API: Letzten Insulinwert abrufen
app.get('/api/last-insulin', async (req, res) => {
    try {
        const connection = await mysql.createConnection(dbConfig);
        const [rows] = await connection.execute('SELECT insulin FROM measurements WHERE insulin IS NOT NULL ORDER BY timestamp DESC LIMIT 1');
        await connection.end();
        res.json({ insulin: rows.length > 0 ? rows[0].insulin : '' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// API: Alle Einträge für die Historie abrufen (die letzten 50)
app.get('/api/history', async (req, res) => {
    try {
        const connection = await mysql.createConnection(dbConfig);
        const [rows] = await connection.execute('SELECT * FROM measurements ORDER BY timestamp DESC LIMIT 50');
        await connection.end();
        res.json(rows);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// API: Neuen Messwert speichern
app.post('/api/measurements', async (req, res) => {
    const { timestamp, measure_type, blood_sugar, insulin } = req.body;
    try {
        const connection = await mysql.createConnection(dbConfig);
        await connection.execute(
            'INSERT INTO measurements (timestamp, measure_type, blood_sugar, insulin) VALUES (?, ?, ?, ?)',
            [timestamp, measure_type, blood_sugar || null, insulin || null]
        );
        await connection.end();
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// API: Bestehenden Messwert aktualisieren (Bearbeiten)
app.put('/api/measurements/:id', async (req, res) => {
    const { id } = req.params;
    const { timestamp, measure_type, blood_sugar, insulin } = req.body;
    try {
        const connection = await mysql.createConnection(dbConfig);
        await connection.execute(
            'UPDATE measurements SET timestamp = ?, measure_type = ?, blood_sugar = ?, insulin = ? WHERE id = ?',
            [timestamp, measure_type, blood_sugar || null, insulin || null, id]
        );
        await connection.end();
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// API: Messwert löschen
app.delete('/api/measurements/:id', async (req, res) => {
    const { id } = req.params;
    try {
        const connection = await mysql.createConnection(dbConfig);
        await connection.execute('DELETE FROM measurements WHERE id = ?', [id]);
        await connection.end();
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// API: Unexportierte Daten abrufen
app.get('/api/unexported', async (req, res) => {
    try {
        const connection = await mysql.createConnection(dbConfig);
        const [rows] = await connection.execute('SELECT * FROM measurements WHERE exported = FALSE ORDER BY timestamp ASC');
        await connection.end();
        res.json(rows);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// API: Tage als exportiert markieren
app.post('/api/mark-exported', async (req, res) => {
    const { ids } = req.body;
    if (!ids || ids.length === 0) return res.json({ success: true });
    
    try {
        const connection = await mysql.createConnection(dbConfig);
        const placeholders = ids.map(() => '?').join(',');
        await connection.execute(`UPDATE measurements SET exported = TRUE WHERE id IN (${placeholders})`, ids);
        await connection.end();
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.listen(3000, () => console.log('Server läuft auf Port 3000'));