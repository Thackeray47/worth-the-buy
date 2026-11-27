const fs = require('fs');
const path = require('path');

const DB_FILE = path.join(__dirname, 'data', 'database.json');

const DEFAULT_DATA = {
  profile: {
    name: "Worth The Buy",
    handle: "vexel_worththebuy_7",
    bio: "Smart finds & utility products actually worth your money ⚡ Cool utility • Daily essentials • Aesthetic decor",
    announce: "🔥 New drops every week — Order directly on WhatsApp!",
    whatsapp: "919876543210", // Default placeholder, owner can edit in Admin Panel
    instagram: "https://www.instagram.com/vexel_worththebuy_7/",
    currency: "₹",
    avatar: "",
    banner: ""
  },
  admin: {
    username: "admin",
    password: "password123" // Default password, can be changed via admin panel
  },
  products: [
    {
      id: "p1",
      name: "Phone Stand Keychain",
      price: "80",
      cat: "Utility",
      desc: "Pocket-size foldable stand for your phone. Ultra-compact and sturdy.",
      emoji: "📱",
      img: "",
      badge: "Best Seller",
      sold: false,
      createdAt: new Date().toISOString()
    },
    {
      id: "p2",
      name: "Mantis Blade Collectible",
      price: "999",
      cat: "Decor",
      desc: "Ultra cool Cyberpunk inspired display blade with premium finish.",
      emoji: "🗡️",
      img: "",
      badge: "Trending",
      sold: false,
      createdAt: new Date().toISOString()
    },
    {
      id: "p3",
      name: "Porsche Key Holder",
      price: "399",
      cat: "Utility",
      desc: "Minimalist automotive aesthetic wall holder for your keys and essentials.",
      emoji: "🔑",
      img: "",
      badge: "Popular",
      sold: false,
      createdAt: new Date().toISOString()
    },
    {
      id: "p4",
      name: "Banana Katana Toy",
      price: "350",
      cat: "Fun",
      desc: "Hilarious and satisfying fidget desk toy with smooth flick blade.",
      emoji: "🍌",
      img: "",
      badge: "Trending",
      sold: false,
      createdAt: new Date().toISOString()
    },
    {
      id: "p5",
      name: "Cute Cat Warrior Figurine",
      price: "249",
      cat: "Decor",
      desc: "Detailed mini samurai cat desk companion that looks amazing on any shelf.",
      emoji: "🐱",
      img: "",
      badge: "Cute",
      sold: false,
      createdAt: new Date().toISOString()
    },
    {
      id: "p6",
      name: "Batman Cat Sculpture",
      price: "199",
      cat: "Decor",
      desc: "The Dark Knight meets cute feline charm. Matte black finish.",
      emoji: "🦇",
      img: "",
      badge: "",
      sold: false,
      createdAt: new Date().toISOString()
    },
    {
      id: "p7",
      name: "Black Panther Geometric Head",
      price: "399",
      cat: "Decor",
      desc: "Polygonal aesthetic panther statue. Premium decor for gaming setups.",
      emoji: "🐆",
      img: "",
      badge: "New Drop",
      sold: false,
      createdAt: new Date().toISOString()
    },
    {
      id: "p8",
      name: "Samurai Incense Holder",
      price: "299",
      cat: "Utility",
      desc: "Traditional samurai incense burner with backflow smoke effect.",
      emoji: "🥷",
      img: "",
      badge: "Aesthetic",
      sold: false,
      createdAt: new Date().toISOString()
    }
  ],
  orders: []
};

// Read Database
function readDB() {
  try {
    if (!fs.existsSync(DB_FILE)) {
      writeDB(DEFAULT_DATA);
      return DEFAULT_DATA;
    }
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    return JSON.parse(raw);
  } catch (err) {
    console.error("Error reading database, using defaults:", err);
    return DEFAULT_DATA;
  }
}

// Write Database
function writeDB(data) {
  try {
    const dir = path.dirname(DB_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf-8');
    return true;
  } catch (err) {
    console.error("Error writing database:", err);
    return false;
  }
}

module.exports = {
  readDB,
  writeDB
};
