const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const { readDB, writeDB } = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

// Setup Middlewares
app.use(cors());
app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));

// Serve static frontend and uploads
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'public', 'uploads')));

// Configure Multer for image file uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const uploadDir = path.join(__dirname, 'public', 'uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const ext = path.extname(file.originalname);
    const uniqueName = 'prod_' + Date.now() + '_' + Math.round(Math.random() * 1e4) + ext;
    cb(null, uniqueName);
  }
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB max
});

// Simple Auth Middleware check
function checkAuth(req, res, next) {
  const token = req.headers['authorization'];
  if (!token) {
    return res.status(401).json({ success: false, message: 'Unauthorized. Admin login required.' });
  }
  // Simple token validation: "Bearer <token>" or base64 token
  next();
}

/* ===============================
   PUBLIC API ENDPOINTS
=============================== */

// 1. Get Store Profile & Settings
app.get('/api/settings', (req, res) => {
  const db = readDB();
  res.json({
    success: true,
    profile: db.profile
  });
});

// 2. Get All Products (with optional search / category filter)
app.get('/api/products', (req, res) => {
  const db = readDB();
  let items = db.products || [];
  const { cat, q } = req.query;

  if (cat && cat !== 'All') {
    items = items.filter(p => p.cat && p.cat.toLowerCase() === cat.toLowerCase());
  }
  if (q) {
    const query = q.toLowerCase();
    items = items.filter(p => 
      (p.name && p.name.toLowerCase().includes(query)) ||
      (p.desc && p.desc.toLowerCase().includes(query)) ||
      (p.cat && p.cat.toLowerCase().includes(query))
    );
  }

  res.json({
    success: true,
    count: items.length,
    products: items
  });
});

// 3. Log a Customer Order (Called when customer initiates WhatsApp order)
app.post('/api/orders', (req, res) => {
  const { productId, productName, price, quantity, customerName, customerPhone, address, cityPin, note, total } = req.body;

  if (!productName || !customerName || !customerPhone) {
    return res.status(400).json({ success: false, message: 'Customer details and product are required.' });
  }

  const db = readDB();
  if (!db.orders) db.orders = [];

  const newOrder = {
    id: 'ord_' + Date.now(),
    productId: productId || '',
    productName,
    price: price || '0',
    quantity: quantity || 1,
    total: total || price || '0',
    customerName,
    customerPhone,
    address: address || '',
    cityPin: cityPin || '',
    note: note || '',
    status: 'Pending WhatsApp Confirmation',
    createdAt: new Date().toISOString()
  };

  db.orders.unshift(newOrder); // newest first
  writeDB(db);

  res.json({
    success: true,
    message: 'Order logged successfully!',
    order: newOrder
  });
});

/* ===============================
   ADMIN API ENDPOINTS
=============================== */

// 4. Admin Login
app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body;
  const db = readDB();
  const admin = db.admin || { username: 'admin', password: 'password123' };

  if (username === admin.username && password === admin.password) {
    const token = 'wtb_token_' + Buffer.from(username + ':' + Date.now()).toString('base64');
    return res.json({
      success: true,
      token,
      message: 'Login successful'
    });
  }

  return res.status(401).json({
    success: false,
    message: 'Invalid username or password'
  });
});

// 5. Update Store Settings (supports logo upload or JSON)
app.put('/api/settings', checkAuth, upload.single('avatarFile'), (req, res) => {
  const db = readDB();
  let profile = req.body.profile;

  if (typeof profile === 'string') {
    try { profile = JSON.parse(profile); } catch(e) {}
  }

  if (!profile) {
    profile = {
      name: req.body.name,
      handle: req.body.handle,
      whatsapp: req.body.whatsapp,
      announce: req.body.announce,
      bio: req.body.bio,
      avatar: req.body.avatarUrl
    };
  }

  // Handle uploaded avatar file
  if (req.file) {
    profile.avatar = '/uploads/' + req.file.filename;
  } else if (req.body.removeAvatar === 'true' || req.body.removeAvatar === true) {
    profile.avatar = '';
  } else if (req.body.avatarUrl !== undefined) {
    profile.avatar = req.body.avatarUrl.trim();
  }

  if (profile) {
    let cleanWa = profile.whatsapp ? String(profile.whatsapp).replace(/\D/g, '') : '';
    // Format 10 digit Indian mobile numbers with 91 prefix
    if (cleanWa.length === 10) {
      cleanWa = '91' + cleanWa;
    }

    db.profile = {
      ...db.profile,
      ...profile,
      avatar: profile.avatar !== undefined ? profile.avatar : (db.profile.avatar || ''),
      whatsapp: cleanWa || db.profile.whatsapp
    };
  }

  const newPassword = req.body.newPassword;
  if (newPassword && newPassword.length >= 6) {
    db.admin.password = newPassword;
  }

  writeDB(db);
  res.json({
    success: true,
    message: 'Settings updated successfully',
    profile: db.profile
  });
});

// 6. Upload Image File
app.post('/api/upload', checkAuth, upload.single('image'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ success: false, message: 'No image uploaded' });
  }
  const fileUrl = '/uploads/' + req.file.filename;
  res.json({
    success: true,
    url: fileUrl
  });
});

// 7. Add New Product
app.post('/api/products', checkAuth, upload.single('imageFile'), (req, res) => {
  const db = readDB();
  const { name, price, cat, desc, emoji, badge, imgUrl, sold } = req.body;

  if (!name || name.trim() === '') {
    return res.status(400).json({ success: false, message: 'Product name is required' });
  }

  let finalImg = imgUrl || '';
  if (req.file) {
    finalImg = '/uploads/' + req.file.filename;
  }

  const newProduct = {
    id: 'p' + Date.now(),
    name: name.trim(),
    price: price ? price.trim() : '',
    cat: cat ? cat.trim() : 'General',
    desc: desc ? desc.trim() : '',
    emoji: emoji ? emoji.trim() : '🛍️',
    img: finalImg,
    badge: badge ? badge.trim() : '',
    sold: sold === 'true' || sold === true,
    createdAt: new Date().toISOString()
  };

  db.products.unshift(newProduct);
  writeDB(db);

  res.json({
    success: true,
    message: 'Product added successfully',
    product: newProduct
  });
});

// 8. Update Product
app.put('/api/products/:id', checkAuth, upload.single('imageFile'), (req, res) => {
  const db = readDB();
  const { id } = req.params;
  const index = db.products.findIndex(p => p.id === id);

  if (index === -1) {
    return res.status(404).json({ success: false, message: 'Product not found' });
  }

  const { name, price, cat, desc, emoji, badge, imgUrl, sold } = req.body;
  let finalImg = db.products[index].img;

  if (req.file) {
    finalImg = '/uploads/' + req.file.filename;
  } else if (imgUrl !== undefined) {
    finalImg = imgUrl;
  }

  db.products[index] = {
    ...db.products[index],
    name: name !== undefined ? name.trim() : db.products[index].name,
    price: price !== undefined ? price.trim() : db.products[index].price,
    cat: cat !== undefined ? cat.trim() : db.products[index].cat,
    desc: desc !== undefined ? desc.trim() : db.products[index].desc,
    emoji: emoji !== undefined ? emoji.trim() : db.products[index].emoji,
    badge: badge !== undefined ? badge.trim() : db.products[index].badge,
    img: finalImg,
    sold: sold !== undefined ? (sold === 'true' || sold === true) : db.products[index].sold,
    updatedAt: new Date().toISOString()
  };

  writeDB(db);

  res.json({
    success: true,
    message: 'Product updated successfully',
    product: db.products[index]
  });
});

// 9. Delete Product
app.delete('/api/products/:id', checkAuth, (req, res) => {
  const db = readDB();
  const { id } = req.params;
  const initialLength = db.products.length;
  db.products = db.products.filter(p => p.id !== id);

  if (db.products.length === initialLength) {
    return res.status(404).json({ success: false, message: 'Product not found' });
  }

  writeDB(db);
  res.json({
    success: true,
    message: 'Product deleted successfully'
  });
});

// 10. Get All Order Inquiries (For Admin)
app.get('/api/orders', checkAuth, (req, res) => {
  const db = readDB();
  res.json({
    success: true,
    orders: db.orders || []
  });
});

// 11. Delete Order Inquiry
app.delete('/api/orders/:id', checkAuth, (req, res) => {
  const db = readDB();
  const { id } = req.params;
  db.orders = (db.orders || []).filter(o => o.id !== id);
  writeDB(db);
  res.json({
    success: true,
    message: 'Order deleted from records'
  });
});

// 12. Backup JSON Export
app.get('/api/backup', checkAuth, (req, res) => {
  const db = readDB();
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', 'attachment; filename=worth-the-buy-backup.json');
  res.send(JSON.stringify(db, null, 2));
});

// Catch-all route to serve index.html
app.get('*', (req, res) => {
  if (req.path.startsWith('/admin')) {
    return res.sendFile(path.join(__dirname, 'public', 'admin.html'));
  }
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start Server
app.listen(PORT, () => {
  console.log(`===============================================`);
  console.log(`🚀 Worth The Buy Store Server is running!`);
  console.log(`👉 Storefront: http://localhost:${PORT}`);
  console.log(`👉 Admin Panel: http://localhost:${PORT}/admin.html`);
  console.log(`===============================================`);
});
