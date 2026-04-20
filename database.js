const fs = require('fs');
const path = require('path');

const DB_FILE = path.join(__dirname, 'data.json');

// Initialize database file if it doesn't exist
function initDB() {
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify({ parcels: [], updates: [], nextId: 1 }, null, 2));
  }
}

// Read database
function readDB() {
  initDB();
  const data = fs.readFileSync(DB_FILE, 'utf8');
  return JSON.parse(data);
}

// Write database
function writeDB(data) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

// Generate tracking number
function generateTrackingNumber() {
  const prefix = 'DHL';
  const random = Math.floor(Math.random() * 1000000000).toString().padStart(9, '0');
  const suffix = 'NG';
  return `${prefix}${random}${suffix}`;
}

// Parcel queries
const parcelQueries = {
  create: (sender, receiver) => {
    const db = readDB();
    const trackingNumber = generateTrackingNumber();
    const newParcel = {
      id: db.nextId++,
      tracking_number: trackingNumber,
      sender,
      receiver,
      status: 'Pending',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    db.parcels.push(newParcel);
    writeDB(db);
    return { id: newParcel.id, trackingNumber };
  },

  getAll: () => {
    const db = readDB();
    return db.parcels.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  },

  getByTrackingNumber: (trackingNumber) => {
    const db = readDB();
    return db.parcels.find(p => p.tracking_number === trackingNumber) || null;
  },

  updateStatus: (id, status) => {
    const db = readDB();
    const parcel = db.parcels.find(p => p.id == id);
    if (parcel) {
      parcel.status = status;
      parcel.updated_at = new Date().toISOString();
      writeDB(db);
    }
    return parcel;
  },

  delete: (id) => {
    const db = readDB();
    const initialLength = db.parcels.length;
    db.parcels = db.parcels.filter(p => p.id != id);
    // Also delete related updates
    db.updates = db.updates.filter(u => u.parcel_id != id);
    writeDB(db);
    return initialLength !== db.parcels.length;
  }
};

// Updates queries
const updateQueries = {
  add: (parcelId, status, location) => {
    const db = readDB();
    const newUpdate = {
      id: db.updates.length + 1,
      parcel_id: parcelId,
      status,
      location: location || null,
      timestamp: new Date().toISOString()
    };
    db.updates.push(newUpdate);
    writeDB(db);
  },

  getByParcelId: (parcelId) => {
    const db = readDB();
    return db.updates
      .filter(u => u.parcel_id == parcelId)
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  }
};

module.exports = { parcelQueries, updateQueries };
