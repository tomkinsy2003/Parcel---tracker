if (process.env.NODE_ENV !== 'production') {
  require('dotenv').config();
};
const express = require('express');
const session = require('express-session');
const cors = require('cors');
const path = require('path');

const { parcelQueries, updateQueries } = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cors());
app.use(express.static(path.join(__dirname, 'public')));

app.use(session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: { secure: false, maxAge: 24 * 60 * 60 * 1000 }
}));

const requireAdmin = (req, res, next) => {
  if (req.session && req.session.isAdmin) {
    next();
  } else {
    res.status(401).json({ error: 'Unauthorized' });
  }
};

app.get('/api/track/:trackingNumber', async (req, res) => {
  try {
    const { trackingNumber } = req.params;
    const parcel = await parcelQueries.getByTrackingNumber(trackingNumber);
    if (!parcel) {
      return res.status(404).json({ error: 'Parcel not found' });
    }
    const updates = await updateQueries.getByParcelId(parcel.id);
    res.json({ parcel, updates });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

app.post('/api/admin/login', (req, res) => {
  const { password } = req.body;
  if (password === process.env.ADMIN_PASSWORD) {
    req.session.isAdmin = true;
    res.json({ success: true });
  } else {
    res.status(401).json({ error: 'Invalid password' });
  }
});

app.post('/api/admin/logout', (req, res) => {
  req.session.destroy();
  res.json({ success: true });
});

app.get('/api/admin/check', (req, res) => {
  res.json({ isAdmin: !!req.session.isAdmin });
});

app.get('/api/admin/parcels', requireAdmin, async (req, res) => {
  try {
    const parcels = await parcelQueries.getAll();
    res.json(parcels);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

app.post('/api/admin/parcels', requireAdmin, async (req, res) => {
  try {
    const { sender, receiver } = req.body;
    if (!sender || !receiver) {
      return res.status(400).json({ error: 'Sender and receiver required' });
    }
    const result = await parcelQueries.create(sender, receiver);
    await updateQueries.add(result.id, 'Pending', 'Shipment created');
    res.status(201).json({ id: result.id, trackingNumber: result.trackingNumber });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

app.put('/api/admin/parcels/:id/status', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { status, location } = req.body;
    if (!['Pending', 'In Transit', 'Delivered'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }
    await parcelQueries.updateStatus(id, status);
    await updateQueries.add(id, status, location || 'Status updated');
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

app.delete('/api/admin/parcels/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    await parcelQueries.delete(id);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
const PORT = process.env.PORT || 3000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`✅ Server running on port ${PORT}`);
  console.log(`✅ Visit http://localhost:${PORT}`);
});
